import type { PartCategory } from '../../types/dto.js'
import { normalizePartNumber } from '../../schemas/part.js'
import { CATEGORY_FIELDS } from '../matching/specs.js'

/**
 * Deterministic row normalization.
 *
 * Parses raw inventory descriptions into the normalized part + inventory
 * schema using explicit rules only: numbers with units, keyword patterns and
 * part-number grammar. Missing values are returned as null with an issue —
 * nothing is invented. The AI assist (importAssist.ts) only handles
 * descriptions these rules cannot parse.
 */

const BRANDS = [
  'SKF', 'NSK', 'FAG', 'NTN', 'Timken', 'Koyo', 'INA', 'Schaeffler', 'ZVL',
  'Omron', 'Autonics', 'Schneider', 'Baumer', 'Turck', 'Siemens', 'ABB',
  'Gates', 'Continental', 'Bando', 'Pix',
  'Airtac', 'Festo', 'CKD', 'ASCO', 'Burkert', 'Janatics', 'SMC',
  'Lovejoy',
]

export type ImportIssueSeverity = 'error' | 'warning'

export interface ImportIssue {
  severity: ImportIssueSeverity
  field: string
  reasonCode: string
  message: string
}

export interface NormalizedPartData {
  category: PartCategory | null
  manufacturer: string | null
  partNumber: string | null
  partName: string
  specifications: Record<string, string | number | null>
  quantity: number | null
  unitPrice: number | null
}

export interface NormalizedRow {
  rowNumber: number
  status: 'ok' | 'needs_review' | 'rejected'
  original: Record<string, string>
  normalized: NormalizedPartData | null
  issues: ImportIssue[]
  duplicateOfRowNumbers: number[]
  existingCatalogPartId: string | null
  existingInventoryId: string | null
}

export interface ColumnMappingResult {
  description: string | null
  quantity: string | null
  rate: string | null
  partNumber: string | null
  manufacturer: string | null
  category: string | null
  unmapped: string[]
  notes: string[]
  aiAssisted: boolean
}

const ALIASES: Record<keyof Omit<ColumnMappingResult, 'unmapped' | 'notes' | 'aiAssisted'>, string[]> = {
  description: ['itemdescription', 'description', 'desc', 'item', 'itemname', 'part', 'partdescription', 'materialdescription', 'spare', 'sparepart', 'particulars', 'nameofitem', 'itemdetails'],
  quantity: ['qty', 'quantity', 'stock', 'stockqty', 'closingstock', 'balanceqty', 'nos', 'noofpcs', 'pcs', 'units', 'quantityavailable'],
  rate: ['rate', 'price', 'unitprice', 'rateinr', 'rate/rs', 'mrp', 'cost', 'unitcost', 'rateperpcs', 'value'],
  partNumber: ['partnumber', 'partno', 'partcode', 'itemcode', 'itemno', 'code', 'sku', 'materialcode', 'catalognumber'],
  manufacturer: ['manufacturer', 'brand', 'make', 'mfr', 'oem', 'supplier'],
  category: ['category', 'type', 'itemtype', 'group'],
}

function canonicalHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function mapColumnsDeterministic(headers: string[]): {
  mapping: Omit<ColumnMappingResult, 'unmapped' | 'notes' | 'aiAssisted'>
  ambiguous: Array<{ role: string; candidates: string[] }>
} {
  const result = {
    description: null as string | null,
    quantity: null as string | null,
    rate: null as string | null,
    partNumber: null as string | null,
    manufacturer: null as string | null,
    category: null as string | null,
  }
  const ambiguous: Array<{ role: string; candidates: string[] }> = []
  const claimed = new Set<string>()

  const assign = (role: string, candidates: string[]) => {
    const chosen = candidates[0] ?? null
    if (candidates.length === 1 && chosen !== null) {
      ;(result as Record<string, string | null>)[role] = chosen
      claimed.add(chosen)
    } else if (candidates.length > 1) {
      ambiguous.push({ role, candidates })
      if (chosen !== null) {
        ;(result as Record<string, string | null>)[role] = chosen
        claimed.add(chosen)
      }
    }
  }

  // Phase 1: exact header matches claim their column unambiguously.
  for (const [role, aliases] of Object.entries(ALIASES) as Array<[string, string[]]>) {
    const exact = headers.filter((header) => aliases.includes(canonicalHeader(header)))
    assign(role, exact)
  }

  // Phase 2: fuzzy (contains) matching only for roles still unmapped and
  // headers not already claimed by another role.
  for (const [role, aliases] of Object.entries(ALIASES) as Array<[string, string[]]>) {
    if ((result as Record<string, string | null>)[role] !== null) continue
    const partial = headers.filter(
      (header) =>
        !claimed.has(header) &&
        aliases.some((alias) => alias.length >= 5 && canonicalHeader(header).includes(alias)),
    )
    assign(role, partial)
  }

  return {
    mapping: result,
    ambiguous,
  }
}

// ---------------------------------------------------------------------------
// Value parsing
// ---------------------------------------------------------------------------

export function parseQuantity(raw: string): { value: number | null; issue?: ImportIssue } {
  const text = raw.trim()
  if (text.length === 0) return { value: null }
  const match = text.replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  if (!match) {
    return {
      value: null,
      issue: {
        severity: 'error',
        field: 'quantity',
        reasonCode: 'QUANTITY_NOT_NUMERIC',
        message: `Quantity "${text}" is not a number.`,
      },
    }
  }
  const value = Number(match[0])
  if (value < 0) {
    return {
      value: null,
      issue: {
        severity: 'error',
        field: 'quantity',
        reasonCode: 'QUANTITY_NEGATIVE',
        message: `Quantity "${text}" is negative.`,
      },
    }
  }
  return { value: Math.round(value) }
}

export function parsePrice(raw: string): { value: number | null; issue?: ImportIssue } {
  const text = raw.trim()
  if (text.length === 0) return { value: null }
  const cleaned = text
    .replace(/[₹]/g, '')
    .replace(/\brs\.?\b/gi, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .replace(/\/-$/, '')
  const match = cleaned.match(/-?\d+(\.\d+)?/)
  if (!match) {
    return {
      value: null,
      issue: {
        severity: 'error',
        field: 'unitPrice',
        reasonCode: 'PRICE_NOT_NUMERIC',
        message: `Price "${text}" is not a number.`,
      },
    }
  }
  const value = Number(match[0])
  if (value < 0) {
    return {
      value: null,
      issue: {
        severity: 'error',
        field: 'unitPrice',
        reasonCode: 'PRICE_NEGATIVE',
        message: `Price "${text}" is negative.`,
      },
    }
  }
  return { value: Math.round(value * 100) / 100 }
}

// ---------------------------------------------------------------------------
// Description parsing (deterministic)
// ---------------------------------------------------------------------------

function findBrand(text: string): string | null {
  for (const brand of BRANDS) {
    if (new RegExp(`\\b${brand}\\b`, 'i').test(text)) return brand
  }
  return null
}

function parseBearingDescription(text: string): Partial<NormalizedPartData> | null {
  const isBearing = /\b(bearing|brg|brgs|bearings)\b/i.test(text)
  if (!isBearing) return null
  const specs: Record<string, string | number | null> = {}

  const numberMatch = text.match(/\b(\d{4,5})(?:\s*[-/]?\s*(2RS|ZZ|2Z|RS|Z|LLU|LLB|DDU))?(?:\s*[-/]?\s*(C[0-4]|CN))?\b/i)
  let partNumber: string | null = null
  if (numberMatch) {
    const series = numberMatch[1] ?? ''
    const sealRaw = numberMatch[2]
    const clearanceRaw = numberMatch[3]
    const seal = sealRaw ? (sealRaw.toUpperCase().replace('2Z', 'ZZ').replace('LLU', '2RS').replace('LLB', '2RS').replace('DDU', '2RS').replace(/^RS$/, '2RS').replace(/^Z$/, 'ZZ')) : null
    const sealCode = seal === '2RS' ? '-2RS' : seal === 'ZZ' ? '-ZZ' : ''
    const clearance = clearanceRaw ? clearanceRaw.toUpperCase() : null
    partNumber = `${series}${sealCode}${clearance ? `/${clearance}` : ''}`
    if (seal) specs.seal_type = seal
    if (clearance) specs.clearance = clearance
  }

  const bore = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*mm\s*(?:bore|id|inner|inner\s*diameter)/i) ?? text.match(/\b(?:bore|id)\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*(?:mm)?/i)
  if (bore) specs.bore_mm = Number(bore[1] ?? 0)
  const od = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*mm\s*(?:od|outer|outer\s*diameter|o\.d\.?)/i) ?? text.match(/\b(?:od|outer\s*diameter)\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*(?:mm)?/i)
  if (od) specs.od_mm = Number(od[1] ?? 0)
  const width = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*mm\s*(?:width|w\b|wide)/i) ?? text.match(/\b(?:width)\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*(?:mm)?/i)
  if (width) specs.width_mm = Number(width[1] ?? 0)

  return { category: 'bearing', partNumber, specifications: specs }
}

function parseSensorDescription(text: string): Partial<NormalizedPartData> | null {
  const isSensor = /\b(prox|proximity|sensor|inductive|photoelectric)\b/i.test(text)
  if (!isSensor) return null
  const specs: Record<string, string | number | null> = {}

  const thread = text.match(/\bM(8|12|18|30)\b/i)
  if (thread) specs.thread = `M${thread[1] ?? ''}`

  const output = text.match(/\b(PNP|NPN)\b/i)
  if (output) specs.output_type = (output[1] ?? '').toUpperCase()

  const noNc = text.match(/\b(NO|NC)\b/i)
  if (noNc) specs.no_nc = (noNc[1] ?? '').toUpperCase()

  const voltage = text.match(/(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*V\s*(AC|DC)?/i)
  if (voltage) {
    const from = voltage[1] ?? ''
    const to = voltage[2]
    const kind = voltage[3]?.toUpperCase()
    specs.operating_voltage = !kind
      ? `${from} V DC`
      : to
        ? `${from}-${to} V ${kind}`
        : `${from} V ${kind}`
  }

  const range = text.match(/\b(\d{1,2}(?:\.\d+)?)\s*mm\s*(?:range|sensing)/i) ?? text.match(/\b(?:range|sensing(?:\s*range)?)\s*(\d{1,2}(?:\.\d+)?)\s*mm/i)
  if (range) specs.sensing_range_mm = Number(range[1] ?? 0)

  // Part number: a token with letters and digits that is not a spec fragment.
  const token = text
    .split(/[\s,;()]+/)
    .map((part) => part.replace(/[^A-Za-z0-9-]/g, ''))
    .find(
      (part) =>
        part.length >= 5 &&
        /[A-Za-z]{2,}/.test(part) &&
        /\d/.test(part) &&
        !/^M\d+$/.test(part) &&
        !/^(?:PNP|NPN|NO|NC)$/i.test(part),
    )
  return { category: 'sensor', partNumber: token ?? null, specifications: specs }
}

function parseBeltDescription(text: string): Partial<NormalizedPartData> | null {
  const isBelt = /\b(belt|v-belt|v belt|pulley belt)\b/i.test(text)
  if (!isBelt) return null
  const specs: Record<string, string | number | null> = {}

  const wedge = text.match(/\b(SPB|SPZ|SPA|SPC)\s*-?\s*(\d{3,4})\b/i)
  if (wedge) {
    const section = (wedge[1] ?? '').toUpperCase()
    specs.belt_section = section
    const length = Number(wedge[2] ?? 0)
    specs.length_mm = length
    return {
      category: 'belt',
      partNumber: `${section}-${length}`,
      specifications: specs,
    }
  }

  const classical = text.match(/\b([A-D])\s*-?\s*(\d{2,3})\b/)
  if (classical) {
    const section = (classical[1] ?? '').toUpperCase()
    const length = Number(classical[2] ?? 0)
    specs.belt_section = section
    specs.length_inches = length
    return {
      category: 'belt',
      partNumber: `${section}-${length}`,
      specifications: specs,
    }
  }
  return { category: 'belt', partNumber: null, specifications: specs }
}

function parseValveDescription(text: string): Partial<NormalizedPartData> | null {
  const isValve = /\b(valve|solenoid)\b/i.test(text)
  if (!isValve) return null
  const specs: Record<string, string | number | null> = {}

  const orifice = text.match(/\b(1\/8|1\/4|3\/8|1\/2|5\/8|3\/4)\s*(?:"|inch|in\b|''|”)?/i)
  if (orifice) specs.orifice = `${orifice[1] ?? ''} inch`

  const voltage = text.match(/\b(\d{2,3})\s*V\s*(AC|DC)\b/i)
  if (voltage) specs.operating_voltage = `${voltage[1] ?? ''} V ${(voltage[2] ?? '').toUpperCase()}`

  const noNc = text.match(/\b(NC|NO)\b/i)
  if (noNc) specs.valve_function = (noNc[1] ?? '').toUpperCase()

  const token = text
    .split(/[\s,;()]+/)
    .map((part) => part.replace(/[^A-Za-z0-9-/.]/g, ''))
    .find(
      (part) =>
        part.length >= 4 &&
        /[A-Za-z]{2,}/.test(part) &&
        /\d/.test(part) &&
        !/^(?:NC|NO)$/i.test(part),
    )
  return { category: 'valve', partNumber: token ?? null, specifications: specs }
}

export function parseDescription(text: string): Partial<NormalizedPartData> {
  const brand = findBrand(text)
  const parsed =
    parseBearingDescription(text) ??
    parseSensorDescription(text) ??
    parseBeltDescription(text) ??
    parseValveDescription(text) ??
    ({} as Partial<NormalizedPartData>)
  return { ...parsed, manufacturer: parsed.manufacturer ?? brand }
}

// ---------------------------------------------------------------------------
// Row normalization
// ---------------------------------------------------------------------------

export function normalizeRow(
  rowNumber: number,
  original: Record<string, string>,
  mapping: Omit<ColumnMappingResult, 'unmapped' | 'notes' | 'aiAssisted'>,
): NormalizedRow {
  const issues: ImportIssue[] = []
  const description = mapping.description ? original[mapping.description] ?? '' : ''
  const mappedPartNumber = mapping.partNumber ? original[mapping.partNumber] ?? '' : ''
  const mappedManufacturer = mapping.manufacturer ? original[mapping.manufacturer] ?? '' : ''
  const mappedCategory = mapping.category ? original[mapping.category] ?? '' : ''

  if (description.trim().length === 0 && mappedPartNumber.trim().length === 0) {
    return {
      rowNumber,
      status: 'rejected',
      original,
      normalized: null,
      issues: [
        {
          severity: 'error',
          field: 'description',
          reasonCode: 'NO_IDENTIFYING_INFORMATION',
          message: 'Row has neither a description nor a part number — nothing to normalize.',
        },
      ],
      duplicateOfRowNumbers: [],
      existingCatalogPartId: null,
      existingInventoryId: null,
    }
  }

  const parsed = parseDescription(description)
  let category: PartCategory | null = parsed.category ?? null
  if (mappedCategory.trim().length > 0) {
    const canonical = mappedCategory.trim().toLowerCase()
    if (['bearing', 'sensor', 'belt', 'valve', 'other'].includes(canonical)) {
      category = canonical as PartCategory
    }
  }

  const partNumber = mappedPartNumber.trim().length > 0 ? mappedPartNumber.trim() : parsed.partNumber ?? null
  const manufacturer =
    mappedManufacturer.trim().length > 0 ? mappedManufacturer.trim() : parsed.manufacturer ?? null

  const specifications: Record<string, string | number | null> = {}
  if (category) {
    for (const field of CATEGORY_FIELDS[category] ?? []) {
      const value = parsed.specifications?.[field.key]
      if (value !== undefined && value !== null) specifications[field.key] = value
    }
  }

  const quantityResult = mapping.quantity
    ? parseQuantity(original[mapping.quantity] ?? '')
    : { value: null as number | null }
  if (quantityResult.issue) issues.push(quantityResult.issue)
  const priceResult = mapping.rate ? parsePrice(original[mapping.rate] ?? '') : { value: null as number | null }
  if (priceResult.issue) issues.push(priceResult.issue)

  if (partNumber === null) {
    issues.push({
      severity: 'error',
      field: 'partNumber',
      reasonCode: 'MISSING_PART_NUMBER',
      message: 'No part number detected — enter one during review before importing.',
    })
  }
  if (quantityResult.value === null) {
    issues.push({
      severity: 'error',
      field: 'quantity',
      reasonCode: 'MISSING_QUANTITY',
      message: 'Quantity is missing or unreadable — confirm it during review.',
    })
  }
  if (priceResult.value === null) {
    issues.push({
      severity: 'warning',
      field: 'unitPrice',
      reasonCode: 'MISSING_PRICE',
      message: 'Unit price is missing — confirm it during review (0 is allowed).',
    })
  }
  if (category === null) {
    issues.push({
      severity: 'warning',
      field: 'category',
      reasonCode: 'MISSING_CATEGORY',
      message: 'Category could not be detected — pick one during review.',
    })
  }

  const hasErrors = issues.some((issue) => issue.severity === 'error')
  const status: NormalizedRow['status'] = hasErrors ? 'needs_review' : 'ok'

  const partName = buildPartName(category, partNumber, description)

  return {
    rowNumber,
    status,
    original,
    normalized: {
      category,
      manufacturer,
      partNumber,
      partName,
      specifications,
      quantity: quantityResult.value,
      unitPrice: priceResult.value,
    },
    issues,
    duplicateOfRowNumbers: [],
    existingCatalogPartId: null,
    existingInventoryId: null,
  }
}

export function buildPartName(
  category: PartCategory | null,
  partNumber: string | null,
  description: string,
): string {
  if (description.trim().length >= 4) return description.trim().slice(0, 200)
  const label = category ?? 'part'
  return partNumber ? `${label} ${partNumber}`.slice(0, 200) : `${label} (unspecified)`.slice(0, 200)
}

export function normalizedPartKey(manufacturer: string | null, partNumber: string | null): string {
  const brand = manufacturer?.trim().length ? manufacturer.trim().toUpperCase() : ''
  return `${brand ? `${brand}::` : ''}${normalizePartNumber(partNumber ?? '')}`
}
