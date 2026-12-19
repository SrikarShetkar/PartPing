import { getSupabase, mapSupabaseError } from './supabase.js'
import { buildPaginationMeta } from '../schemas/common.js'
import { fetchOrganizationMap } from './organizations.service.js'
import type { ActivityDto, Paginated } from '../types/dto.js'

export interface ListActivityQuery {
  page: number
  pageSize: number
  organizationId?: string
  entityType?: string
}

interface ActivityRow {
  id: string
  organization_id: string
  entity_type: string
  entity_id: string
  action: string
  metadata: Record<string, unknown>
  created_at: string
}

export async function listActivity(query: ListActivityQuery): Promise<Paginated<ActivityDto>> {
  const db = getSupabase()
  let request = db
    .from('activity_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (query.organizationId) request = request.eq('organization_id', query.organizationId)
  if (query.entityType) request = request.eq('entity_type', query.entityType)

  const { data, error, count } = await request.range(
    (query.page - 1) * query.pageSize,
    query.page * query.pageSize - 1,
  )
  if (error) throw mapSupabaseError(error)

  const rows = (data ?? []) as ActivityRow[]
  const organizations = await fetchOrganizationMap(rows.map((row) => row.organization_id))

  return {
    data: rows.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      organizationName: organizations.get(row.organization_id)?.name ?? 'Unknown',
      entityType: row.entity_type,
      entityId: row.entity_id,
      action: row.action,
      metadata: row.metadata ?? {},
      createdAt: row.created_at,
    })),
    pagination: buildPaginationMeta(query.page, query.pageSize, count ?? rows.length),
  }
}
