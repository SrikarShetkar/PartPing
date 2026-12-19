import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta, sanitizeSearch } from '../schemas/common.js'
import {
  REQUEST_TRANSITIONS,
  type CreateRequestInput,
  type ListRequestsQuery,
  type UpdateRequestInput,
} from '../schemas/request.js'
import { fetchOrganizationMap } from './organizations.service.js'
import type {
  EmergencyRequestDto,
  Paginated,
  RequestStatus,
  RequestUrgency,
  PartCategory,
} from '../types/dto.js'

interface RequestRow {
  id: string
  requester_organization_id: string
  raw_description: string | null
  requested_category: PartCategory | null
  requested_part_number: string | null
  required_specifications: Record<string, string | number | null>
  quantity: number
  urgency: RequestUrgency
  production_loss_per_hour: number
  required_by: string | null
  delivery_address: string | null
  latitude: number | null
  longitude: number | null
  status: RequestStatus
  created_at: string
  updated_at: string
}

export function mapRequest(row: RequestRow, requesterName: string): EmergencyRequestDto {
  return {
    id: row.id,
    requesterOrganizationId: row.requester_organization_id,
    requesterName,
    rawDescription: row.raw_description,
    requestedCategory: row.requested_category,
    requestedPartNumber: row.requested_part_number,
    requiredSpecifications: row.required_specifications ?? {},
    quantity: row.quantity,
    urgency: row.urgency,
    productionLossPerHour: row.production_loss_per_hour,
    requiredBy: row.required_by,
    deliveryAddress: row.delivery_address,
    latitude: row.latitude,
    longitude: row.longitude,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listRequests(query: ListRequestsQuery): Promise<Paginated<EmergencyRequestDto>> {
  const db = getSupabase()
  let request = db
    .from('emergency_requests')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (query.status) request = request.eq('status', query.status)
  if (query.urgency) request = request.eq('urgency', query.urgency)
  if (query.requesterOrganizationId) {
    request = request.eq('requester_organization_id', query.requesterOrganizationId)
  }
  if (query.search) {
    const search = sanitizeSearch(query.search)
    request = request.or(
      `requested_part_number.ilike.%${search}%,raw_description.ilike.%${search}%`,
    )
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as RequestRow[]
  const organizations = await fetchOrganizationMap(rows.map((row) => row.requester_organization_id))
  return {
    data: rows.map((row) =>
      mapRequest(row, organizations.get(row.requester_organization_id)?.name ?? 'Unknown'),
    ),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getRequest(id: string): Promise<EmergencyRequestDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('emergency_requests')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Emergency request ${id} not found`)

  const row = data as RequestRow
  const organizations = await fetchOrganizationMap([row.requester_organization_id])
  return mapRequest(
    row,
    organizations.get(row.requester_organization_id)?.name ?? 'Unknown',
  )
}

export async function createRequest(input: CreateRequestInput): Promise<EmergencyRequestDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('emergency_requests')
    .insert({
      requester_organization_id: input.requesterOrganizationId,
      raw_description: input.rawDescription ?? null,
      requested_category: input.requestedCategory ?? null,
      requested_part_number: input.requestedPartNumber,
      required_specifications: input.requiredSpecifications,
      quantity: input.quantity,
      urgency: input.urgency,
      production_loss_per_hour: input.productionLossPerHour,
      required_by: input.requiredBy ?? null,
      delivery_address: input.deliveryAddress ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      status: 'open',
    })
    .select('*')
    .single()
  if (error) throw mapSupabaseError(error)

  const row = data as RequestRow
  await db.from('activity_logs').insert({
    organization_id: row.requester_organization_id,
    entity_type: 'request',
    entity_id: row.id,
    action: 'request.created',
    metadata: {
      urgency: row.urgency,
      part_number: row.requested_part_number,
      quantity: row.quantity,
    },
  })

  return getRequest(row.id)
}

export async function updateRequest(
  id: string,
  input: UpdateRequestInput,
): Promise<EmergencyRequestDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('emergency_requests')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Emergency request ${id} not found`)
  const current = data as RequestRow

  if (input.status !== undefined && input.status !== current.status) {
    const allowed = REQUEST_TRANSITIONS[current.status] ?? []
    if (!allowed.includes(input.status)) {
      throw new HttpError(
        409,
        'TRANSITION_NOT_ALLOWED',
        `Cannot move request from ${current.status} to ${input.status}`,
      )
    }
  }

  const patch: Record<string, unknown> = {}
  if (input.status !== undefined) patch.status = input.status
  if (input.rawDescription !== undefined) patch.raw_description = input.rawDescription
  if (input.deliveryAddress !== undefined) patch.delivery_address = input.deliveryAddress
  if (input.requiredBy !== undefined) patch.required_by = input.requiredBy

  const { error: updateError } = await db
    .from('emergency_requests')
    .update(patch)
    .eq('id', id)
  if (updateError) throw mapSupabaseError(updateError)

  await db.from('activity_logs').insert({
    organization_id: current.requester_organization_id,
    entity_type: 'request',
    entity_id: id,
    action: input.status !== undefined ? `request.${input.status}` : 'request.updated',
    metadata: { previous_status: current.status },
  })

  return getRequest(id)
}

export async function cancelRequest(id: string): Promise<EmergencyRequestDto> {
  const db = getSupabase()
  const { data, error } = await db
    .from('emergency_requests')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Emergency request ${id} not found`)
  const current = data as RequestRow

  if (current.status === 'cancelled') return getRequest(id)
  const allowed = REQUEST_TRANSITIONS[current.status] ?? []
  if (!allowed.includes('cancelled')) {
    throw new HttpError(
      409,
      'TRANSITION_NOT_ALLOWED',
      `A ${current.status} request cannot be cancelled`,
    )
  }

  return updateRequest(id, { status: 'cancelled' })
}
