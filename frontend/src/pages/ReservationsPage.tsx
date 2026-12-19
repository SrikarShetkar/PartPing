import { useState } from 'react'
import { CalendarClock, CirclePause, CirclePlay, Clock, PackageCheck, PackageX } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { Badge } from '../components/ui/Badge'
import { Tabs } from '../components/ui/Tabs'
import { Table, TBody, TD, TH, THead } from '../components/ui/Table'
import { Pagination } from '../components/ui/Pagination'
import { ErrorState } from '../components/ui/ErrorState'
import { EmptyState } from '../components/ui/EmptyState'
import { LoadingBlock } from '../components/ui/Skeleton'
import { useApi } from '../hooks/useApi'
import { useNow } from '../hooks/useNow'
import { reservationsApi } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import { reservationStatusMeta, shortRef } from '../features/requests/status'
import type { Reservation, ReservationStatus } from '../types/api'
import { formatDuration, formatINR, formatDateTime, hoursRemaining } from '../utils/format'
import { cn } from '../utils/cn'

type TabId = 'all' | 'pending_confirmation' | 'active' | 'expiring' | 'confirmed' | 'closed'

const tabs: Array<{ id: TabId; label: string; statuses?: ReservationStatus[] }> = [
  { id: 'all', label: 'All reservations' },
  { id: 'pending_confirmation', label: 'Pending confirmation', statuses: ['pending_confirmation'] },
  { id: 'active', label: 'Active holds', statuses: ['active'] },
  { id: 'expiring', label: 'Expiring soon' },
  { id: 'confirmed', label: 'Confirmed orders', statuses: ['confirmed'] },
  { id: 'closed', label: 'Cancelled / expired', statuses: ['cancelled', 'expired'] },
]

const PAGE_SIZE = 10

function matchesTab(tab: TabId, reservation: Reservation, now: number): boolean {
  if (tab === 'all') return true
  if (tab === 'expiring') {
    return (
      ['active', 'pending_confirmation'].includes(reservation.status) &&
      hoursRemaining(reservation.expiresAt, now) < 12
    )
  }
  const option = tabs.find((entry) => entry.id === tab)
  return Boolean(option?.statuses?.includes(reservation.status))
}

export function ReservationsPage() {
  const { selectedOrganization, selectedOrganizationId } = useOrganizations()
  const [tab, setTab] = useState<TabId>('all')
  const [page, setPage] = useState(1)
  const now = useNow(30_000)

  const result = useApi(
    () =>
      reservationsApi.list({
        requesterOrganizationId: selectedOrganizationId ?? undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    [selectedOrganizationId, page],
  )

  const reservations = result.data?.data ?? []
  const pagination = result.data?.pagination

  const filtered = reservations.filter((reservation) => matchesTab(tab, reservation, now))

  const statCards = [
    {
      label: 'Awaiting supplier confirmation',
      value: filtered.filter((r) => r.status === 'pending_confirmation').length,
      icon: Clock,
      tone: 'amber',
    },
    {
      label: 'Active holds',
      value: filtered.filter((r) => r.status === 'active').length,
      icon: CalendarClock,
      tone: 'teal',
    },
    {
      label: 'Expiring within 12 h',
      value: filtered.filter(
        (r) =>
          ['active', 'pending_confirmation'].includes(r.status) &&
          hoursRemaining(r.expiresAt, now) < 12,
      ).length,
      icon: CirclePause,
      tone: 'red',
    },
    {
      label: 'Confirmed orders',
      value: filtered.filter((r) => r.status === 'confirmed').length,
      icon: PackageCheck,
      tone: 'default',
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Stock commitments"
        title="Reservations"
        description={`Temporary stock holds for ${selectedOrganization?.name ?? 'this organization'}. Holds are created exclusively through the transactional database function and expire automatically.`}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="panel p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
                <Icon
                  className={cn(
                    'size-4',
                    stat.tone === 'amber' && 'text-amber-brand',
                    stat.tone === 'teal' && 'text-teal-brand',
                    stat.tone === 'red' && 'text-critical',
                    stat.tone === 'default' && 'text-slate-400',
                  )}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-xl font-semibold text-navy-900 tabular-nums">{stat.value}</p>
            </div>
          )
        })}
      </div>

      <Panel noPadding>
        <Tabs
          aria-label="Filter reservations by status"
          tabs={tabs.map((entry) => ({ id: entry.id, label: entry.label }))}
          activeId={tab}
          onChange={(id) => {
            setTab(id as TabId)
            setPage(1)
          }}
          className="px-2"
        />

        <div className={cn(result.loading && 'p-4')}>
          {result.loading ? (
            <LoadingBlock label="Loading reservations" />
          ) : result.error ? (
            <div className="p-4">
              <ErrorState
                title="Reservations unavailable"
                message={result.error}
                onRetry={result.refetch}
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<PackageX className="size-4" aria-hidden="true" />}
                title="No reservations in this state"
                description="Nothing matches this filter for the selected organization. Holds are created through the reservation workflow, not from this screen."
              />
            </div>
          ) : (
            <Table fixed minWidth={1000}>
              <THead>
                <tr>
                  <TH className="w-[13%]">Reservation</TH>
                  <TH className="w-[15%]">Part</TH>
                  <TH className="w-[16%]">Supplier</TH>
                  <TH className="w-[6%] text-right">Qty</TH>
                  <TH className="w-[11%] text-right">Value</TH>
                  <TH className="w-[13%]">Status</TH>
                  <TH className="w-[15%]">Expiry</TH>
                  <TH className="w-[11%] text-right">Created</TH>
                  <TH className="w-[10%]" aria-label="State" />
                </tr>
              </THead>
              <TBody>
                {filtered.map((reservation) => {
                  const meta = reservationStatusMeta[reservation.status]
                  const remaining = hoursRemaining(reservation.expiresAt, now)
                  const expiring =
                    ['active', 'pending_confirmation'].includes(reservation.status) && remaining < 12
                  return (
                    <tr key={reservation.id} className="hover:bg-slate-50/70">
                      <TD>
                        <p className="font-mono text-xs font-semibold text-navy-900">
                          {shortRef(reservation.id)}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          request {shortRef(reservation.requestId)}
                        </p>
                      </TD>
                      <TD>
                        <p className="font-mono text-xs font-medium text-navy-800">
                          {reservation.partNumber ?? '—'}
                        </p>
                        <p className="mt-0.5 max-w-[200px] truncate text-[10px] text-slate-500">
                          {reservation.partName ?? ''}
                        </p>
                      </TD>
                      <TD className="truncate text-xs" title={reservation.supplierName}>
                        {reservation.supplierName}
                      </TD>
                      <TD className="text-right font-mono text-xs">{reservation.reservedQuantity}</TD>
                      <TD className="text-right font-mono text-xs font-semibold">
                        {formatINR(reservation.reservedQuantity * reservation.unitPrice)}
                      </TD>
                      <TD>
                        <Badge tone={meta.tone} dot={meta.dot} className="whitespace-nowrap">
                          {meta.label}
                        </Badge>
                      </TD>
                      <TD>
                        <p
                          className={cn(
                            'text-xs font-medium tabular-nums',
                            expiring && 'text-critical',
                          )}
                        >
                          {['active', 'pending_confirmation'].includes(reservation.status)
                            ? formatDuration(remaining)
                            : formatDateTime(reservation.expiresAt)}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {['active', 'pending_confirmation'].includes(reservation.status)
                            ? `${formatDateTime(reservation.expiresAt)} · auto-releases`
                            : reservation.status === 'confirmed'
                              ? 'Hold converted to order'
                              : 'Hold ended'}
                        </p>
                      </TD>
                      <TD className="text-right text-xs whitespace-nowrap text-slate-500">
                        {formatDateTime(reservation.createdAt)}
                      </TD>
                      <TD>
                        <div className="flex justify-end">
                          {reservation.status === 'pending_confirmation' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-deep">
                              <CirclePlay className="size-3" aria-hidden="true" />
                              Awaiting reply
                            </span>
                          ) : reservation.status === 'active' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-deep">
                              <PackageCheck className="size-3" aria-hidden="true" />
                              Stock held
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">No action</span>
                          )}
                        </div>
                      </TD>
                    </tr>
                  )
                })}
              </TBody>
            </Table>
          )}
        </div>

        {pagination && pagination.total > 0 ? (
          <Pagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={setPage}
          />
        ) : null}

        <div className="border-t border-slate-100 px-4 py-2.5">
          <p className="hidden text-[10px] text-slate-400 sm:block">
            Expiry countdowns are computed from database timestamps. Cancelling, confirming or extending
            a hold requires the supplier workflow that arrives in Phase 5 — nothing on this page
            fakes those actions.
          </p>
          <p className="text-[10px] text-slate-400 sm:hidden">Swipe horizontally to see all columns</p>
        </div>
      </Panel>
    </div>
  )
}
