import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta } from '../schemas/common.js'
import { fetchOrganizationMap } from './organizations.service.js'
import { fetchPartMap } from './parts.service.js'
import type { ReservationDto, ReservationStatus, Paginated } from '../types/dto.js'

export interface ListReservationsQuery {
  page: number
  pageSize: number
  status?: ReservationStatus
  requesterOrganizationId?: string
  supplierOrganizationId?: string
}

interface ReservationRow {
  id: string
  request_id: string
  inventory_id: string
  supplier_offer_id: string | null
  requester_organization_id: string
  supplier_organization_id: string
  reserved_quantity: number
  unit_price: number
  status: ReservationStatus
  expires_at: string
  confirmed_at: string | null
  created_at: string
  updated_at: string
}

interface InventoryLookupRow {
  id: string
  part_id: string
}

export interface ReservationDetail extends ReservationDto {
  partNumber: string | null
  partName: string | null
}

export async function listReservations(
  query: ListReservationsQuery,
): Promise<Paginated<ReservationDetail>> {
  const db = getSupabase()
  let request = db
    .from('reservations')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (query.status) request = request.eq('status', query.status)
  if (query.requesterOrganizationId) {
    request = request.eq('requester_organization_id', query.requesterOrganizationId)
  }
  if (query.supplierOrganizationId) {
    request = request.eq('supplier_organization_id', query.supplierOrganizationId)
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as ReservationRow[]
  const organizationIds = [
    ...rows.map((row) => row.requester_organization_id),
    ...rows.map((row) => row.supplier_organization_id),
  ]
  const organizations = await fetchOrganizationMap(organizationIds)

  const partInfo = await fetchPartInfoForInventory(rows.map((row) => row.inventory_id))

  return {
    data: rows.map((row) => ({
      id: row.id,
      requestId: row.request_id,
      inventoryId: row.inventory_id,
      supplierOfferId: row.supplier_offer_id,
      requesterOrganizationId: row.requester_organization_id,
      requesterName: organizations.get(row.requester_organization_id)?.name ?? 'Unknown',
      supplierOrganizationId: row.supplier_organization_id,
      supplierName: organizations.get(row.supplier_organization_id)?.name ?? 'Unknown',
      reservedQuantity: row.reserved_quantity,
      unitPrice: row.unit_price,
      status: row.status,
      expiresAt: row.expires_at,
      confirmedAt: row.confirmed_at,
      createdAt: row.created_at,
      partNumber: partInfo.get(row.inventory_id)?.partNumber ?? null,
      partName: partInfo.get(row.inventory_id)?.partName ?? null,
    })),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getReservation(id: string): Promise<ReservationDetail> {
  const db = getSupabase()
  const { data, error } = await db.from('reservations').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Reservation ${id} not found`)
  return mapReservationDetail(data as ReservationRow)
}

async function mapReservationDetail(row: ReservationRow): Promise<ReservationDetail> {
  const organizations = await fetchOrganizationMap([
    row.requester_organization_id,
    row.supplier_organization_id,
  ])
  const partInfo = await fetchPartInfoForInventory([row.inventory_id])
  return {
    id: row.id,
    requestId: row.request_id,
    inventoryId: row.inventory_id,
    supplierOfferId: row.supplier_offer_id,
    requesterOrganizationId: row.requester_organization_id,
    requesterName: organizations.get(row.requester_organization_id)?.name ?? 'Unknown',
    supplierOrganizationId: row.supplier_organization_id,
    supplierName: organizations.get(row.supplier_organization_id)?.name ?? 'Unknown',
    reservedQuantity: row.reserved_quantity,
    unitPrice: row.unit_price,
    status: row.status,
    expiresAt: row.expires_at,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    partNumber: partInfo.get(row.inventory_id)?.partNumber ?? null,
    partName: partInfo.get(row.inventory_id)?.partName ?? null,
  }
}

async function fetchPartInfoForInventory(
  inventoryIds: string[],
): Promise<Map<string, { partNumber: string; partName: string }>> {
  const map = new Map<string, { partNumber: string; partName: string }>()
  if (inventoryIds.length === 0) return map
  const db = getSupabase()
  const { data, error } = await db
    .from('inventory')
    .select('id, part_id')
    .in('id', inventoryIds)
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as InventoryLookupRow[]
  const parts = await fetchPartMap(rows.map((row) => row.part_id))
  for (const row of rows) {
    const part = parts.get(row.part_id)
    if (part) {
      map.set(row.id, { partNumber: part.part_number, partName: part.part_name })
    }
  }
  return map
}

// ---------------------------------------------------------------------------
// Transactional workflows (service interface for later phases; no HTTP routes
// expose these yet — supplier confirmation flows arrive in Phase 3+).
// ---------------------------------------------------------------------------

export interface CreateReservationInput {
  requestId: string
  inventoryId: string
  requesterOrganizationId: string
  supplierOrganizationId: string
  quantity: number
  unitPrice: number
  supplierOfferId?: string
  expiresAt?: string
}

export async function createReservation(input: CreateReservationInput): Promise<string> {
  const db = getSupabase()
  const { data, error } = await db.rpc('reserve_inventory', {
    p_request_id: input.requestId,
    p_inventory_id: input.inventoryId,
    p_requester_organization_id: input.requesterOrganizationId,
    p_supplier_organization_id: input.supplierOrganizationId,
    p_quantity: input.quantity,
    p_unit_price: input.unitPrice,
    p_supplier_offer_id: input.supplierOfferId ?? null,
    p_expires_at: input.expiresAt ?? null,
  })
  if (error) throw mapSupabaseError(error)
  return data as string
}

export async function cancelReservation(id: string): Promise<boolean> {
  const db = getSupabase()
  const { data, error } = await db.rpc('cancel_reservation', { p_reservation_id: id })
  if (error) throw mapSupabaseError(error)
  return data as boolean
}

export async function confirmReservation(id: string): Promise<boolean> {
  const db = getSupabase()
  const { data, error } = await db.rpc('confirm_reservation', { p_reservation_id: id })
  if (error) throw mapSupabaseError(error)
  return data as boolean
}

export async function expireReservations(): Promise<number> {
  const db = getSupabase()
  const { data, error } = await db.rpc('expire_reservations')
  if (error) throw mapSupabaseError(error)
  return data as number
}
