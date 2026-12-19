import { getSupabase, mapSupabaseError } from './supabase.js'
import { HttpError } from '../utils/HttpError.js'
import { buildPaginationMeta } from '../schemas/common.js'
import { fetchOrganizationMap } from './organizations.service.js'
import { fetchPartMap } from './parts.service.js'
import type {
  SupplierOfferDto,
  Paginated,
  CompatibilityStatus,
  OfferStatus,
} from '../types/dto.js'

export interface ListOffersQuery {
  page: number
  pageSize: number
  requestId?: string
  status?: OfferStatus
  compatibilityStatus?: CompatibilityStatus
  supplierOrganizationId?: string
}

interface OfferRow {
  id: string
  request_id: string
  inventory_id: string
  supplier_organization_id: string
  offered_quantity: number
  unit_price: number
  estimated_delivery_minutes: number
  delivery_cost: number
  compatibility_status: CompatibilityStatus
  compatibility_explanation: string | null
  status: OfferStatus
  expires_at: string | null
  created_at: string
  updated_at: string
}

interface InventoryLookupRow {
  id: string
  part_id: string
}

export async function listOffers(query: ListOffersQuery): Promise<Paginated<SupplierOfferDto>> {
  const db = getSupabase()
  let request = db
    .from('supplier_offers')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (query.requestId) request = request.eq('request_id', query.requestId)
  if (query.status) request = request.eq('status', query.status)
  if (query.compatibilityStatus) {
    request = request.eq('compatibility_status', query.compatibilityStatus)
  }
  if (query.supplierOrganizationId) {
    request = request.eq('supplier_organization_id', query.supplierOrganizationId)
  }

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as OfferRow[]
  const organizations = await fetchOrganizationMap(rows.map((row) => row.supplier_organization_id))

  return {
    data: rows.map((row) => {
      const supplier = organizations.get(row.supplier_organization_id)
      return {
        id: row.id,
        requestId: row.request_id,
        inventoryId: row.inventory_id,
        supplierOrganizationId: row.supplier_organization_id,
        supplierName: supplier?.name ?? 'Unknown supplier',
        supplierLatitude: supplier?.latitude ?? null,
        supplierLongitude: supplier?.longitude ?? null,
        offeredQuantity: row.offered_quantity,
        unitPrice: row.unit_price,
        estimatedDeliveryMinutes: row.estimated_delivery_minutes,
        deliveryCost: row.delivery_cost,
        compatibilityStatus: row.compatibility_status,
        compatibilityExplanation: row.compatibility_explanation,
        status: row.status,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      }
    }),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}

export async function getOffer(id: string): Promise<SupplierOfferDto> {
  const db = getSupabase()
  const { data, error } = await db.from('supplier_offers').select('*').eq('id', id).maybeSingle()
  if (error) throw mapSupabaseError(error)
  if (!data) throw HttpError.notFound(`Offer ${id} not found`)

  const row = data as OfferRow
  const organizations = await fetchOrganizationMap([row.supplier_organization_id])
  const supplier = organizations.get(row.supplier_organization_id)
  return {
    id: row.id,
    requestId: row.request_id,
    inventoryId: row.inventory_id,
    supplierOrganizationId: row.supplier_organization_id,
    supplierName: supplier?.name ?? 'Unknown supplier',
    supplierLatitude: supplier?.latitude ?? null,
    supplierLongitude: supplier?.longitude ?? null,
    offeredQuantity: row.offered_quantity,
    unitPrice: row.unit_price,
    estimatedDeliveryMinutes: row.estimated_delivery_minutes,
    deliveryCost: row.delivery_cost,
    compatibilityStatus: row.compatibility_status,
    compatibilityExplanation: row.compatibility_explanation,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  }
}

/** Decorates offers with the offered part, used by the matching screen. */
export async function fetchPartsForOffers(
  offers: SupplierOfferDto[],
): Promise<Map<string, { partNumber: string; partName: string; manufacturer: string }>> {
  const map = new Map<string, { partNumber: string; partName: string; manufacturer: string }>()
  if (offers.length === 0) return map
  const db = getSupabase()
  const { data, error } = await db
    .from('inventory')
    .select('id, part_id')
    .in('id', offers.map((offer) => offer.inventoryId))
  if (error) throw mapSupabaseError(error)

  const inventoryRows = (data ?? []) as InventoryLookupRow[]
  const parts = await fetchPartMap(inventoryRows.map((row) => row.part_id))
  for (const row of inventoryRows) {
    const part = parts.get(row.part_id)
    if (part) {
      map.set(row.id, {
        partNumber: part.part_number,
        partName: part.part_name,
        manufacturer: part.manufacturer,
      })
    }
  }
  return map
}
