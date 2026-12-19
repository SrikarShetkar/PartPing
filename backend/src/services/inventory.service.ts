import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta, sanitizeSearch } from '../schemas/common.js'
import {
  deriveStockStatus,
  type CreateInventoryInput,
  type ListInventoryQuery,
  type UpdateInventoryInput,
} from '../schemas/inventory.js'
import { fetchOrganizationMap } from './organizations.service.js'
import { fetchPartMap, mapPart, type PartRow } from './parts.service.js'
import type {
  InventoryDto,
  Paginated,
  StockCondition,
  StockStatus,
  InventorySource,
} from '../types/dto.js'

interface InventoryRow {
  id: string
  organization_id: string
  part_id: string
  quantity_available: number
  quantity_reserved: number
  unit_price: number
  currency: string
  condition: StockCondition
  stock_status: StockStatus
  source_type: InventorySource
  last_verified_at: string | null
  created_at: string
  updated_at: string
}

function mapInventory(
  row: InventoryRow,
  organizationName: string,
  part: InventoryDto['part'],
): InventoryDto {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationName,
    part,
    quantityAvailable: row.quantity_available,
    quantityReserved: row.quantity_reserved,
    quantityFree: row.quantity_available - row.quantity_reserved,
    unitPrice: row.unit_price,
    currency: row.currency,
    condition: row.condition,
    stockStatus: row.stock_status,
    sourceType: row.source_type,
    lastVerifiedAt: row.last_verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listInventory(query: ListInventoryQuery): Promise<Paginated<InventoryDto>> {
  const db = getSupabase()

  // Inventory search targets part fields, so resolve matching part ids first.
  let partIds: string[] | null = null
  if (query.search) {
    const search = sanitizeSearch(query.search)
    const { data, error } = await db
      .from('parts')
      .select('id, category')
      .or(
        `part_number.ilike.%${search}%,normalized_part_number.ilike.%${search}%,part_name.ilike.%${search}%,manufacturer.ilike.%${search}%`,
      )
      .limit(500)
    if (error) throw mapSupabaseError(error)
    partIds = (data ?? []).map((row: { id: string }) => row.id)
    if (partIds.length === 0) {
      return {
        data: [],
        pagination: buildPaginationMeta(query.page, query.pageSize, 0),
      }
    }
  }

  let request = db
    .from('inventory')
    .select('*', { count: 'exact' })
    .order('updated_at', { ascending: false })

  if (partIds) request = request.in('part_id', partIds)
  if (query.organizationId) request = request.eq('organization_id', query.organizationId)
  if (query.partId) request = request.eq('part_id', query.partId)
  if (query.stockStatus) request = request.eq('stock_status', query.stockStatus)
  if (query.condition) request = request.eq('condition', query.condition)
  if (query.category) {
    const { data, error } = await db
      .from('parts')
      .select('id')
      .eq('category', query.category)
      .limit(500)
    if (error) throw mapSupabaseError(error)
    const categoryIds = (data ?? []).map((row: { id: string }) => row.id)
    if (categoryIds.length === 0) {
      return { data: [], pagination: buildPaginationMeta(query.page, query.pageSize, 0) }
    }
    request = partIds
      ? request.in('part_id', partIds.filter((id) => categoryIds.includes(id)))
      : request.in('part_id', categoryIds)
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as InventoryRow[]
  const organizations = await fetchOrganizationMap(rows.map((row) => row.organization_id))
  const parts = await fetchPartMap(rows.map((row) => row.part_id))

  const fallbackPart = (id: string): InventoryDto['part'] => ({
    id,
    category: 'other',
    manufacturer: 'Unknown',
    partNumber: 'Unknown',
    normalizedPartNumber: 'UNKNOWN',
    partName: 'Unresolved part',
    description: null,
    specifications: {},
    unitOfMeasure: 'pcs',
    createdAt: '',
    updatedAt: '',
  })

  return {
    data: rows.map((row) =>
      mapInventory(
        row,
        organizations.get(row.organization_id)?.name ?? 'Unknown organization',
        parts.has(row.part_id)
          ? mapPart(parts.get(row.part_id) as PartRow)
          : fallbackPart(row.part_id),
      ),
    ),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getInventory(id: string): Promise<InventoryDto> {
  const db = getSupabase()
  const { data, error } = await db.from('inventory').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Inventory record ${id} not found`)

  const row = data as InventoryRow
  const organizations = await fetchOrganizationMap([row.organization_id])
  const parts = await fetchPartMap([row.part_id])
  return mapInventory(
    row,
    organizations.get(row.organization_id)?.name ?? 'Unknown organization',
    mapPart(parts.get(row.part_id) as never),
  )
}

export async function createInventory(input: CreateInventoryInput): Promise<InventoryDto> {
  const db = getSupabase()
  const stockStatus = input.stockStatus ?? deriveStockStatus(input.quantityAvailable)
  const { data, error } = await db
    .from('inventory')
    .insert({
      organization_id: input.organizationId,
      part_id: input.partId,
      quantity_available: input.quantityAvailable,
      quantity_reserved: 0,
      unit_price: input.unitPrice,
      currency: input.currency,
      condition: input.condition,
      stock_status: stockStatus,
      source_type: input.sourceType,
      last_verified_at: input.lastVerifiedAt ?? new Date().toISOString(),
    })
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') {
      throw new HttpError(
        409,
        'DUPLICATE',
        'This organization already has an inventory record for that part',
      )
    }
    throw mapSupabaseError(error)
  }

  const row = data as InventoryRow
  await logInventoryActivity(row, 'inventory.created')
  return getInventory(row.id)
}

export async function updateInventory(
  id: string,
  input: UpdateInventoryInput,
): Promise<InventoryDto> {
  const db = getSupabase()

  const { data: existing, error: fetchError } = await db
    .from('inventory')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (fetchError) throw mapSupabaseError(fetchError)
  if (!existing) throw HttpError.notFound(`Inventory record ${id} not found`)
  const current = existing as InventoryRow

  const patch: Record<string, unknown> = {}
  if (input.quantityAvailable !== undefined) {
    patch.quantity_available = input.quantityAvailable
    // Recompute the stock status unless one was provided or the record is archived.
    if (input.stockStatus === undefined && current.stock_status !== 'archived') {
      patch.stock_status = deriveStockStatus(input.quantityAvailable)
    }
    patch.last_verified_at = input.lastVerifiedAt ?? new Date().toISOString()
  }
  if (input.unitPrice !== undefined) patch.unit_price = input.unitPrice
  if (input.condition !== undefined) patch.condition = input.condition
  if (input.stockStatus !== undefined) patch.stock_status = input.stockStatus
  if (input.lastVerifiedAt !== undefined) patch.last_verified_at = input.lastVerifiedAt

  const { error } = await db.from('inventory').update(patch).eq('id', id)
  if (error) throw mapSupabaseError(error)

  await logInventoryActivity({ ...(current as InventoryRow), ...patch } as InventoryRow, 'inventory.updated')
  return getInventory(id)
}

export interface InventoryRemovalResult {
  id: string
  action: 'deleted' | 'archived'
  message: string
}

/**
 * Safe removal: records referenced by reservations (active or historical) are
 * archived instead of deleted so transaction history stays intact.
 */
export async function removeInventory(id: string): Promise<InventoryRemovalResult> {
  const db = getSupabase()
  const { data, error } = await db.from('inventory').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Inventory record ${id} not found`)
  const row = data as InventoryRow

  const { count, error: countError } = await db
    .from('reservations')
    .select('id', { count: 'exact', head: true })
    .eq('inventory_id', id)
  if (countError) throw mapSupabaseError(countError)

  if ((count ?? 0) > 0) {
    const { error: archiveError } = await db
      .from('inventory')
      .update({ stock_status: 'archived' })
      .eq('id', id)
    if (archiveError) throw mapSupabaseError(archiveError)
    await logInventoryActivity(row, 'inventory.archived')
    return {
      id,
      action: 'archived',
      message: 'Record archived because reservations reference its history.',
    }
  }

  const { error: deleteError } = await db.from('inventory').delete().eq('id', id)
  if (deleteError) throw mapSupabaseError(deleteError)
  await logInventoryActivity(row, 'inventory.deleted')
  return { id, action: 'deleted', message: 'Record deleted.' }
}

async function logInventoryActivity(row: InventoryRow, action: string): Promise<void> {
  const db = getSupabase()
  await db.from('activity_logs').insert({
    organization_id: row.organization_id,
    entity_type: 'inventory',
    entity_id: row.id,
    action,
    metadata: {
      quantity_available: row.quantity_available,
      source_type: row.source_type,
    },
  })
}

