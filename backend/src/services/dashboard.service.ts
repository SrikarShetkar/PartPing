import { getSupabase, mapSupabaseError } from './supabase.js'
import type { DashboardSummaryDto } from '../types/dto.js'

/**
 * Database-derived counts via the dashboard_summary SQL function. No economic
 * impact is fabricated here — only figures computed from real rows.
 */
export async function getDashboardSummary(
  organizationId?: string,
): Promise<DashboardSummaryDto> {
  const db = getSupabase()
  const { data, error } = await db.rpc('dashboard_summary', {
    p_organization_id: organizationId ?? null,
  })
  if (error) throw mapSupabaseError(error)

  const payload = data as Record<string, unknown>
  return {
    openRequests: Number(payload.openRequests ?? 0),
    criticalOpenRequests: Number(payload.criticalOpenRequests ?? 0),
    inventoryRecords: Number(payload.inventoryRecords ?? 0),
    inStockRecords: Number(payload.inStockRecords ?? 0),
    unitsAvailable: Number(payload.unitsAvailable ?? 0),
    activeReservations: Number(payload.activeReservations ?? 0),
    pendingOffers: Number(payload.pendingOffers ?? 0),
    requestsPerDay: Array.isArray(payload.requestsPerDay)
      ? (payload.requestsPerDay as DashboardSummaryDto['requestsPerDay'])
      : [],
  }
}
