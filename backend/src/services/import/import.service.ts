import { getSupabase, mapSupabaseError } from '../supabase.js'
import { HttpError } from '../../utils/HttpError.js'
import { env } from '../../config/env.js'
import { parseInventoryTable, type ParsedTable } from './fileParser.js'
import {
  mapColumnsDeterministic,
  normalizeRow,
  normalizedPartKey,
  type ColumnMappingResult,
  type NormalizedRow,
} from './rowNormalizer.js'
import { aiMapColumns, aiNormalizeDescriptions } from '../ai/importAssist.js'
import { normalizePartNumber } from '../../schemas/part.js'
import { deriveStockStatus } from '../../schemas/inventory.js'

/**
 * Inventory ingestion pipeline: preview (parse + normalize + duplicate flags,
 * nothing written except a queued import job) and confirm (user-reviewed rows
 * are inserted; retrying a completed import is a no-op).
 */

export interface ImportPreviewInput {
  organizationId: string
  filename: string
  buffer: Buffer
  mimeType?: string
}

export interface ImportPreviewResponse {
  importId: string
  organizationId: string
  filename: string
  sourceType: 'csv' | 'excel'
  mapping: ColumnMappingResult
  rows: NormalizedRow[]
  counts: { total: number; ok: number; needsReview: number; rejected: number }
  aiAssisted: string[]
  notes: string[]
}

export interface ConfirmRowInput {
  rowNumber: number
  action: 'import' | 'skip'
  category: 'bearing' | 'sensor' | 'belt' | 'valve' | 'other'
  manufacturer?: string | null
  partNumber?: string | null
  partName?: string | null
  specifications?: Record<string, string | number | null>
  quantity?: number | null
  unitPrice?: number | null
}

export interface ConfirmRowResult {
  rowNumber: number
  status: 'created' | 'updated' | 'skipped' | 'rejected'
  reason?: string
  inventoryId?: string
  partId?: string
}

export interface ImportRecordDto {
  id: string
  organizationId: string
  filename: string
  sourceType: 'csv' | 'excel' | 'manual' | 'paper'
  totalRows: number
  successfulRows: number
  rejectedRows: number
  status: 'queued' | 'processing' | 'completed' | 'failed'
  errorDetails: Array<{ row?: number; reason?: string }>
  createdAt: string
  updatedAt: string
}

interface ImportRow {
  id: string
  organization_id: string
  filename: string
  source_type: string
  total_rows: number
  successful_rows: number
  rejected_rows: number
  status: string
  error_details: Array<{ row?: number; reason?: string }>
  created_at: string
  updated_at: string
}

function mapImportRow(row: ImportRow): ImportRecordDto {
  return {
    id: row.id,
    organizationId: row.organization_id,
    filename: row.filename,
    sourceType: row.source_type as ImportRecordDto['sourceType'],
    totalRows: row.total_rows,
    successfulRows: row.successful_rows,
    rejectedRows: row.rejected_rows,
    status: row.status as ImportRecordDto['status'],
    errorDetails: Array.isArray(row.error_details) ? row.error_details : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function previewImport(input: ImportPreviewInput): Promise<ImportPreviewResponse> {
  const table: ParsedTable = await parseInventoryTable(input.buffer, input.filename, input.mimeType)

  const aiAssisted: string[] = []
  const notes: string[] = []

  // --- Column mapping (deterministic first, AI only for ambiguity) --------
  const deterministic = mapColumnsDeterministic(table.headers)
  let mapping: ColumnMappingResult = {
    ...deterministic.mapping,
    unmapped: table.headers.filter(
      (header) =>
        !Object.values(deterministic.mapping).includes(header),
    ),
    notes: [],
    aiAssisted: false,
  }

  const needsAi =
    deterministic.ambiguous.length > 0 ||
    (mapping.description === null && mapping.partNumber === null)

  if (needsAi && (deterministic.ambiguous.length > 0 || mapping.quantity === null || mapping.rate === null)) {
    const assist = await aiMapColumns(table.headers)
    if (assist) {
      const merged = { ...mapping }
      for (const role of ['description', 'quantity', 'rate', 'partNumber', 'manufacturer', 'category'] as const) {
        if (merged[role] === null && assist[role] !== null) {
          merged[role] = assist[role]
          aiAssisted.push(`column:${role}`)
        }
      }
      mapping = {
        ...merged,
        unmapped: table.headers.filter(
          (header) => !Object.values(merged).slice(0, 6).includes(header),
        ),
        notes: mapping.notes,
        aiAssisted: true,
      }
      notes.push('Gemini assisted with ambiguous column headers.')
    } else if (deterministic.ambiguous.length > 0) {
      for (const ambiguity of deterministic.ambiguous) {
        notes.push(
          `Ambiguous ${ambiguity.role} columns (${ambiguity.candidates.join(', ')}) — used ${ambiguity.candidates[0]}. Verify during review.`,
        )
      }
    }
  } else if (deterministic.ambiguous.length > 0) {
    for (const ambiguity of deterministic.ambiguous) {
      notes.push(
        `Ambiguous ${ambiguity.role} columns (${ambiguity.candidates.join(', ')}) — used ${ambiguity.candidates[0]}. Verify during review.`,
      )
    }
  }

  if (mapping.description === null && mapping.partNumber === null) {
    throw new HttpError(
      422,
      'INVALID_COLUMNS',
      `No description or part-number column found. Detected headers: ${table.headers.join(', ')}.`,
    )
  }
  if (mapping.quantity === null) {
    notes.push('No quantity column detected — every row will require a quantity during review.')
  }
  if (mapping.rate === null) {
    notes.push('No price column detected — every row will require a unit price during review.')
  }

  // --- Row normalization ----------------------------------------------------
  let rows: NormalizedRow[] = table.rows.map((row, index) =>
    normalizeRow(index + 1, row, {
      description: mapping.description,
      quantity: mapping.quantity,
      rate: mapping.rate,
      partNumber: mapping.partNumber,
      manufacturer: mapping.manufacturer,
      category: mapping.category,
    }),
  )

  // AI assist for rows where no part number could be parsed deterministically.
  const unresolved = rows
    .filter((row) => row.normalized !== null && row.normalized.partNumber === null)
    .map((row) => ({
      index: rows.indexOf(row),
      description: mapping.description ? row.original[mapping.description] ?? '' : '',
    }))
  if (unresolved.length > 0) {
    const assist = await aiNormalizeDescriptions(unresolved)
    if (assist) {
      rows = rows.map((row, index) => {
        const help = assist.get(index)
        if (!help || row.normalized === null) return row
        const normalized = { ...row.normalized }
        if (normalized.partNumber === null && help.partNumber) {
          normalized.partNumber = help.partNumber
          aiAssisted.push(`row:${row.rowNumber}`)
        }
        if (normalized.category === null && help.category) normalized.category = help.category
        if (normalized.manufacturer === null && help.manufacturer) {
          normalized.manufacturer = help.manufacturer
        }
        if (normalized.specifications && help.specifications) {
          normalized.specifications = { ...help.specifications, ...normalized.specifications }
        }
        return {
          ...row,
          normalized,
          status:
            row.status === 'needs_review' &&
            normalized.partNumber !== null &&
            normalized.quantity !== null
              ? 'ok'
              : row.status,
        }
      })
      notes.push(`Gemini parsed ${unresolved.length} description(s) the rule-based parser could not read.`)
    } else if (unresolved.length > 0) {
      notes.push(
        `${unresolved.length} row(s) had no recognizable part number. AI assist is unavailable — fill them during review.`,
      )
    }
  }

  // --- Duplicate detection --------------------------------------------------
  const byKey = new Map<string, number[]>()
  for (const row of rows) {
    if (!row.normalized?.partNumber) continue
    const key = normalizedPartKey(row.normalized.manufacturer, row.normalized.partNumber)
    byKey.set(key, [...(byKey.get(key) ?? []), row.rowNumber])
  }
  rows = rows.map((row) => {
    if (!row.normalized?.partNumber) return row
    const key = normalizedPartKey(row.normalized.manufacturer, row.normalized.partNumber)
    const duplicates = (byKey.get(key) ?? []).filter((number) => number !== row.rowNumber)
    if (duplicates.length === 0) return row
    return {
      ...row,
      duplicateOfRowNumbers: duplicates,
      issues: [
        ...row.issues,
        {
          severity: 'warning' as const,
          field: 'partNumber',
          reasonCode: 'DUPLICATE_IN_FILE',
          message: `Same part appears in row(s) ${duplicates.join(', ')} — confirm each entry.`,
        },
      ],
    }
  })

  // --- Database duplicate checks -------------------------------------------
  const db = getSupabase()
  const identifiable = rows.filter((row) => row.normalized?.partNumber)
  if (identifiable.length > 0) {
    const normalizedNumbers = [
      ...new Set(identifiable.map((row) => normalizePartNumber(row.normalized?.partNumber ?? ''))),
    ]
    const { data: partData, error: partError } = await db
      .from('parts')
      .select('id, manufacturer, normalized_part_number')
      .in('normalized_part_number', normalizedNumbers.slice(0, 200))
    if (partError) throw mapSupabaseError(partError)

    const partByKey = new Map(
      ((partData ?? []) as Array<{ id: string; manufacturer: string; normalized_part_number: string }>).map(
        (part) => [`${part.manufacturer.toUpperCase()}::${part.normalized_part_number}`, part],
      ),
    )
    const partByNumber = new Map(
      ((partData ?? []) as Array<{ id: string; manufacturer: string; normalized_part_number: string }>).map(
        (part) => [part.normalized_part_number, part],
      ),
    )

    rows = rows.map((row) => {
      if (!row.normalized?.partNumber) return row
      const normalized = normalizePartNumber(row.normalized.partNumber)
      const withBrand = row.normalized.manufacturer
        ? partByKey.get(`${row.normalized.manufacturer.toUpperCase()}::${normalized}`)
        : undefined
      const match = withBrand ?? partByNumber.get(normalized)
      if (!match) return row
      return {
        ...row,
        existingCatalogPartId: match.id,
        issues: [
          ...row.issues,
          {
            severity: 'warning' as const,
            field: 'partNumber',
            reasonCode: 'EXISTS_IN_CATALOG',
            message: 'This part already exists in the catalog — confirming will reuse the existing entry.',
          },
        ],
      }
    })

    const partIds = [...new Set(rows.map((row) => row.existingCatalogPartId).filter((id): id is string => id !== null))]
    if (partIds.length > 0) {
      const { data: inventoryData, error: inventoryError } = await db
        .from('inventory')
        .select('id, part_id')
        .eq('organization_id', input.organizationId)
        .in('part_id', partIds)
      if (inventoryError) throw mapSupabaseError(inventoryError)
      const inventoryByPart = new Map(
        ((inventoryData ?? []) as Array<{ id: string; part_id: string }>).map((entry) => [
          entry.part_id,
          entry.id,
        ]),
      )
      rows = rows.map((row) => {
        if (!row.existingCatalogPartId) return row
        const existingInventory = inventoryByPart.get(row.existingCatalogPartId)
        if (!existingInventory) return row
        return {
          ...row,
          existingInventoryId: existingInventory,
          issues: [
            ...row.issues,
            {
              severity: 'warning' as const,
              field: 'inventory',
              reasonCode: 'EXISTING_STOCK_RECORD',
              message: 'This organization already stocks this part — confirming will update the existing record.',
            },
          ],
        }
      })
    }
  }

  // --- Persist the queued import job ---------------------------------------
  const counts = {
    total: rows.length,
    ok: rows.filter((row) => row.status === 'ok').length,
    needsReview: rows.filter((row) => row.status === 'needs_review').length,
    rejected: rows.filter((row) => row.status === 'rejected').length,
  }

  const { data: importData, error: importError } = await db
    .from('inventory_imports')
    .insert({
      organization_id: input.organizationId,
      filename: input.filename,
      source_type: table.sourceType,
      total_rows: counts.total,
      successful_rows: 0,
      rejected_rows: counts.rejected,
      status: 'queued',
      error_details: [],
    })
    .select('*')
    .single()
  if (importError) throw mapSupabaseError(importError)

  return {
    importId: (importData as ImportRow).id,
    organizationId: input.organizationId,
    filename: input.filename,
    sourceType: table.sourceType,
    mapping,
    rows,
    counts,
    aiAssisted: [...new Set(aiAssisted)],
    notes,
  }
}

export interface ConfirmImportInput {
  importId: string
  rows: ConfirmRowInput[]
}

export interface ConfirmImportResponse {
  import: ImportRecordDto
  results: ConfirmRowResult[]
  alreadyCompleted: boolean
}

export async function confirmImport(input: ConfirmImportInput): Promise<ConfirmImportResponse> {
  const db = getSupabase()
  const { data: importData, error: importError } = await db
    .from('inventory_imports')
    .select('*')
    .eq('id', input.importId)
    .maybeSingle()
  if (importError) throw mapSupabaseError(importError)
  if (!importData) throw HttpError.notFound(`Import ${input.importId} not found`)
  const record = importData as ImportRow

  // Idempotency: confirming a completed import again never re-writes stock.
  if (record.status === 'completed') {
    return { import: mapImportRow(record), results: [], alreadyCompleted: true }
  }

  const results: ConfirmRowResult[] = []
  let created = 0
  let updated = 0
  let rejected = 0

  for (const row of input.rows) {
    if (row.action === 'skip') {
      results.push({ rowNumber: row.rowNumber, status: 'skipped' })
      continue
    }

    const partNumber = row.partNumber?.trim() ?? ''
    if (partNumber.length === 0) {
      rejected += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'rejected',
        reason: 'MISSING_PART_NUMBER: no part number provided.',
      })
      continue
    }
    const quantity = row.quantity ?? null
    if (quantity === null || !Number.isInteger(quantity) || quantity < 0) {
      rejected += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'rejected',
        reason: 'MISSING_QUANTITY: quantity must be a whole number of 0 or more.',
      })
      continue
    }
    const unitPrice = row.unitPrice ?? null
    if (unitPrice === null || unitPrice < 0) {
      rejected += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'rejected',
        reason: 'MISSING_PRICE: unit price must be 0 or more.',
      })
      continue
    }

    try {
      const normalized = normalizePartNumber(partNumber)
      // Find or create the catalog part.
      const { data: partData, error: partError } = await db
        .from('parts')
        .select('id, manufacturer')
        .eq('normalized_part_number', normalized)
        .limit(2)
      if (partError) throw mapSupabaseError(partError)
      const partRows = (partData ?? []) as Array<{ id: string; manufacturer?: string | null }>
      const exact =
        partRows.find(
          (part) =>
            !row.manufacturer ||
            (part.manufacturer ?? '').toUpperCase() === row.manufacturer.toUpperCase(),
        ) ?? partRows[0]

      let partId: string
      if (exact) {
        partId = exact.id
      } else {
        const { data: newPart, error: newPartError } = await db
          .from('parts')
          .insert({
            category: row.category,
            manufacturer: row.manufacturer?.trim() || 'Unspecified',
            part_number: partNumber,
            normalized_part_number: normalized,
            part_name: row.partName?.trim() || `${row.category} ${partNumber}`,
            specifications: row.specifications ?? {},
          })
          .select('id')
          .single()
        if (newPartError) {
          if (newPartError.code === '23505') {
            // Raced creation — reuse the existing row.
            const { data: existing, error: existingError } = await db
              .from('parts')
              .select('id')
              .eq('normalized_part_number', normalized)
              .limit(1)
            if (existingError) throw mapSupabaseError(existingError)
            partId = ((existing ?? []) as Array<{ id: string }>)[0]?.id ?? ''
            if (!partId) throw mapSupabaseError(newPartError)
          } else {
            throw mapSupabaseError(newPartError)
          }
        } else {
          partId = (newPart as { id: string }).id
        }
      }

      const { data: existingInventory, error: inventoryError } = await db
        .from('inventory')
        .select('id')
        .eq('organization_id', record.organization_id)
        .eq('part_id', partId)
        .maybeSingle()
      if (inventoryError) throw mapSupabaseError(inventoryError)

      if (existingInventory) {
        const { error: updateError } = await db
          .from('inventory')
          .update({
            quantity_available: quantity,
            unit_price: unitPrice,
            stock_status: deriveStockStatus(quantity),
            source_type: record.source_type === 'excel' ? 'excel' : 'csv',
            last_verified_at: new Date().toISOString(),
          })
          .eq('id', (existingInventory as { id: string }).id)
        if (updateError) throw mapSupabaseError(updateError)
        updated += 1
        results.push({
          rowNumber: row.rowNumber,
          status: 'updated',
          inventoryId: (existingInventory as { id: string }).id,
          partId,
        })
      } else {
        const { data: newInventory, error: newInventoryError } = await db
          .from('inventory')
          .insert({
            organization_id: record.organization_id,
            part_id: partId,
            quantity_available: quantity,
            quantity_reserved: 0,
            unit_price: unitPrice,
            currency: 'INR',
            condition: 'new',
            stock_status: deriveStockStatus(quantity),
            source_type: record.source_type === 'excel' ? 'excel' : 'csv',
            last_verified_at: new Date().toISOString(),
          })
          .select('id')
          .single()
        if (newInventoryError) {
          if (newInventoryError.code === '23505') {
            rejected += 1
            results.push({
              rowNumber: row.rowNumber,
              status: 'rejected',
              reason: 'DUPLICATE_STOCK: this organization already has a stock record for that part.',
            })
            continue
          }
          throw mapSupabaseError(newInventoryError)
        }
        created += 1
        results.push({
          rowNumber: row.rowNumber,
          status: 'created',
          inventoryId: (newInventory as { id: string }).id,
          partId,
        })
      }
    } catch (error) {
      rejected += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'rejected',
        reason: error instanceof Error ? error.message : 'Unknown row error.',
      })
    }
  }

  const { error: finalizeError } = await db
    .from('inventory_imports')
    .update({
      status: 'completed',
      successful_rows: created + updated,
      rejected_rows: rejected,
      error_details: results
        .filter((result) => result.status === 'rejected')
        .map((result) => ({ row: result.rowNumber, reason: result.reason })),
    })
    .eq('id', input.importId)
  if (finalizeError) throw mapSupabaseError(finalizeError)

  await db.from('activity_logs').insert({
    organization_id: record.organization_id,
    entity_type: 'import',
    entity_id: record.id,
    action: 'inventory.imported',
    metadata: {
      filename: record.filename,
      created,
      updated,
      rejected,
      total: input.rows.length,
    },
  })

  const { data: refreshed, error: refreshError } = await db
    .from('inventory_imports')
    .select('*')
    .eq('id', input.importId)
    .single()
  if (refreshError) throw mapSupabaseError(refreshError)

  return { import: mapImportRow(refreshed as ImportRow), results, alreadyCompleted: false }
}

export async function listImportHistory(organizationId?: string): Promise<ImportRecordDto[]> {
  const db = getSupabase()
  let query = db
    .from('inventory_imports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)
  if (organizationId) query = query.eq('organization_id', organizationId)
  const { data, error } = await query
  if (error) throw mapSupabaseError(error)
  return (data ?? []).map((row) => mapImportRow(row as ImportRow))
}

export const importLimits = {
  maxFileKb: env.IMPORT_MAX_FILE_KB,
  maxRows: env.IMPORT_MAX_ROWS,
}
