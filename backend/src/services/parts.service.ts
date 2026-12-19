import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta, sanitizeSearch } from '../schemas/common.js'
import {
  normalizePartNumber,
  type CreatePartInput,
  type ListPartsQuery,
} from '../schemas/part.js'
import type { PartDto, PartCategory, Paginated } from '../types/dto.js'

export interface PartRow {
  id: string
  category: PartCategory
  manufacturer: string
  part_number: string
  normalized_part_number: string
  part_name: string
  description: string | null
  specifications: Record<string, string | number | null>
  unit_of_measure: string
  created_at: string
  updated_at: string
}

export function mapPart(row: PartRow): PartDto {
  return {
    id: row.id,
    category: row.category,
    manufacturer: row.manufacturer,
    partNumber: row.part_number,
    normalizedPartNumber: row.normalized_part_number,
    partName: row.part_name,
    description: row.description,
    specifications: row.specifications ?? {},
    unitOfMeasure: row.unit_of_measure,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listParts(query: ListPartsQuery): Promise<Paginated<PartDto>> {
  const db = getSupabase()
  let request = db
    .from('parts')
    .select('*', { count: 'exact' })
    .order('part_number', { ascending: true })

  if (query.category) request = request.eq('category', query.category)
  if (query.manufacturer) {
    request = request.ilike('manufacturer', `%${sanitizeSearch(query.manufacturer)}%`)
  }
  if (query.search) {
    const search = sanitizeSearch(query.search)
    request = request.or(
      `part_number.ilike.%${search}%,normalized_part_number.ilike.%${search}%,part_name.ilike.%${search}%,manufacturer.ilike.%${search}%`,
    )
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as PartRow[]
  return {
    data: rows.map(mapPart),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getPart(id: string): Promise<PartDto> {
  const db = getSupabase()
  const { data, error } = await db.from('parts').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Part ${id} not found`)
  return mapPart(data as PartRow)
}

export async function createPart(input: CreatePartInput): Promise<PartDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('parts')
    .insert({
      category: input.category,
      manufacturer: input.manufacturer,
      part_number: input.partNumber,
      normalized_part_number: normalizePartNumber(input.partNumber),
      part_name: input.partName,
      description: input.description ?? null,
      specifications: input.specifications,
      unit_of_measure: input.unitOfMeasure,
    })
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') {
      throw new HttpError(
        409,
        'DUPLICATE',
        `Part ${input.partNumber} from ${input.manufacturer} already exists in the catalog`,
      )
    }
    throw mapSupabaseError(error)
  }
  return mapPart(data as PartRow)
}

export async function fetchPartMap(ids: string[]): Promise<Map<string, PartRow>> {
  const map = new Map<string, PartRow>()
  if (ids.length === 0) return map
  const db = getSupabase()
  const { data, error } = await db.from('parts').select('*').in('id', ids)
  if (error) throw mapSupabaseError(error)
  for (const row of (data ?? []) as PartRow[]) map.set(row.id, row)
  return map
}
