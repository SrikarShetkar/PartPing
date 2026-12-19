import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta, sanitizeSearch } from '../schemas/common.js'
import type {
  ListOrganizationsQuery,
  CreateOrganizationInput,
} from '../schemas/organization.js'
import type { OrganizationDto, Paginated } from '../types/dto.js'

interface OrganizationRow {
  id: string
  name: string
  organization_type: 'factory' | 'dealer' | 'repair_shop'
  industrial_area: string
  address: string
  latitude: number | null
  longitude: number | null
  contact_name: string | null
  contact_phone: string | null
  contact_email: string | null
  verification_status: 'unverified' | 'verified'
  created_at: string
  updated_at: string
}

export function mapOrganization(row: OrganizationRow): OrganizationDto {
  return {
    id: row.id,
    name: row.name,
    organizationType: row.organization_type,
    industrialArea: row.industrial_area,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    verificationStatus: row.verification_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toOrganizationPayload(input: CreateOrganizationInput) {
  return {
    name: input.name,
    organization_type: input.organizationType,
    industrial_area: input.industrialArea,
    address: input.address,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    contact_name: input.contactName ?? null,
    contact_phone: input.contactPhone ?? null,
    contact_email: input.contactEmail ?? null,
    verification_status: input.verificationStatus ?? 'unverified',
  }
}

export async function listOrganizations(
  query: ListOrganizationsQuery,
): Promise<Paginated<OrganizationDto>> {
  const db = getSupabase()
  let request = db
    .from('organizations')
    .select('*', { count: 'exact' })
    .order('name', { ascending: true })

  if (query.organizationType) request = request.eq('organization_type', query.organizationType)
  if (query.industrialArea) {
    request = request.ilike('industrial_area', `%${sanitizeSearch(query.industrialArea)}%`)
  }
  if (query.verificationStatus) {
    request = request.eq('verification_status', query.verificationStatus)
  }
  if (query.search) {
    const search = sanitizeSearch(query.search)
    request = request.or(
      `name.ilike.%${search}%,industrial_area.ilike.%${search}%,address.ilike.%${search}%`,
    )
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as OrganizationRow[]
  return {
    data: rows.map(mapOrganization),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getOrganization(id: string): Promise<OrganizationDto> {
  const db = getSupabase()
  const { data, error } = await db.from('organizations').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Organization ${id} not found`)
  return mapOrganization(data as OrganizationRow)
}

export async function createOrganization(input: CreateOrganizationInput): Promise<OrganizationDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('organizations')
    .insert(toOrganizationPayload(input))
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') {
      throw new HttpError(
        409,
        'DUPLICATE',
        'An organization with a conflicting identity already exists',
      )
    }
    throw mapSupabaseError(error)
  }
  return mapOrganization(data as OrganizationRow)
}

/** Batch lookup used by other services to decorate rows with organization names. */
export async function fetchOrganizationMap(
  ids: string[],
): Promise<Map<string, OrganizationRow>> {
  const map = new Map<string, OrganizationRow>()
  if (ids.length === 0) return map
  const db = getSupabase()
  const { data, error } = await db.from('organizations').select('*').in('id', ids)
  if (error) throw mapSupabaseError(error)
  for (const row of (data ?? []) as OrganizationRow[]) map.set(row.id, row)
  return map
}
