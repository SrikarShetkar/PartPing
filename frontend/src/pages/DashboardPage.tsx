import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  PackageCheck,
  Plus,
  Siren,
  Timer,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { Badge } from '../components/ui/Badge'
import { DemoBanner } from '../components/ui/DemoBanner'
import { ErrorState } from '../components/ui/ErrorState'
import { Skeleton, LoadingBlock } from '../components/ui/Skeleton'
import { RequestsTable } from '../components/requests/RequestsTable'
import { QuickActions } from '../components/dashboard/QuickActions'
import {
  ActivityFeed,
  IncomingDemandPanel,
  SupplierNetworkPanel,
} from '../components/dashboard/ActivityFeed'
import { useApi } from '../hooks/useApi'
import { activityApi, dashboardApi, organizationsApi, requestsApi } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import { useRole } from '../features/role/useRole'
import { formatNumber } from '../utils/format'

const tooltipStyle = {
  contentStyle: {
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 12,
    boxShadow: '0 4px 12px rgba(16,28,43,0.08)',
  },
  cursor: { fill: 'rgba(13,148,136,0.06)' },
}

export function DashboardPage() {
  const { isSupplier } = useRole()
  const { selectedOrganization, selectedOrganizationId } = useOrganizations()

  const summary = useApi(
    () => dashboardApi.summary(selectedOrganizationId ?? undefined),
    [selectedOrganizationId],
  )
  const recentRequests = useApi(
    () =>
      requestsApi.list({
        requesterOrganizationId: selectedOrganizationId ?? undefined,
        page: 1,
        pageSize: 5,
      }),
    [selectedOrganizationId],
  )
  const activity = useApi(
    () =>
      activityApi.list({
        organizationId: selectedOrganizationId ?? undefined,
        page: 1,
        pageSize: 6,
      }),
    [selectedOrganizationId],
  )
  const dealers = useApi(
    () => organizationsApi.list({ organizationType: 'dealer', pageSize: 6 }),
    [],
  )

  const criticalRequest = (recentRequests.data?.data ?? []).find(
    (request) => request.urgency === 'critical' && ['open', 'matched'].includes(request.status),
  )
  const chartData = (summary.data?.requestsPerDay ?? []).map((entry) => ({
    ...entry,
    label: entry.day.slice(5),
  }))

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={isSupplier ? 'Supplier desk · demonstration view' : 'Operations overview'}
        title="Command Center"
        description={
          isSupplier
            ? 'Incoming emergency demand across the PartPing network, with live counts from the PartPing database.'
            : `A live picture of downtime incidents, stock and holds${
                selectedOrganization ? ` for ${selectedOrganization.name}` : ''
              }. Every figure below is a database count — nothing is fabricated.`
        }
        actions={
          <>
            <Link to="/analytics">
              <Button icon={<TrendingUp className="size-4" aria-hidden="true" />}>Impact analytics</Button>
            </Link>
            <Link to="/requests/new">
              <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />}>
                New emergency request
              </Button>
            </Link>
          </>
        }
      />

      <DemoBanner>
        Seeded demonstration dataset — the organizations, stock and requests come from the live
        PartPing database, but the records themselves are fictional.
      </DemoBanner>

      {criticalRequest ? (
        <section className="flex flex-col gap-3 rounded-md border border-red-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-red-50 text-critical">
              <Siren className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy-900">
                Critical: {criticalRequest.requestedPartNumber} needed by {criticalRequest.requesterName}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {criticalRequest.quantity} required · line-down · reported{' '}
                {new Date(criticalRequest.createdAt).toLocaleDateString('en-IN')}
              </p>
            </div>
          </div>
          <Link
            to={`/matches?request=${criticalRequest.id}`}
            className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-md bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            Compare offers
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      {summary.loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="panel p-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-16" />
              <Skeleton className="mt-2 h-3 w-28" />
            </div>
          ))}
        </div>
      ) : summary.error ? (
        <ErrorState
          title="Dashboard summary unavailable"
          message={summary.error}
          onRetry={summary.refetch}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Open emergency requests"
            value={String(summary.data?.openRequests ?? 0)}
            icon={Siren}
            tone="red"
            hint={`${summary.data?.criticalOpenRequests ?? 0} critical`}
            badge={<Badge tone="teal">Measured</Badge>}
          />
          <StatCard
            label="Inventory records"
            value={formatNumber(summary.data?.inventoryRecords ?? 0)}
            icon={PackageCheck}
            tone="teal"
            hint={`${summary.data?.inStockRecords ?? 0} currently in stock`}
            badge={<Badge tone="teal">Measured</Badge>}
          />
          <StatCard
            label="Active reservations"
            value={String(summary.data?.activeReservations ?? 0)}
            icon={CalendarClock}
            tone="amber"
            hint="Awaiting or holding stock"
            badge={<Badge tone="teal">Measured</Badge>}
          />
          <StatCard
            label="Pending offers"
            value={String(summary.data?.pendingOffers ?? 0)}
            icon={Timer}
            tone="default"
            hint={`${formatNumber(summary.data?.unitsAvailable ?? 0)} free units on record`}
            badge={<Badge tone="teal">Measured</Badge>}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Panel
            title="Recent emergency requests"
            eyebrow="Work queue"
            noPadding
            action={
              <Link
                to="/requests"
                className="focus-ring inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-xs font-medium text-teal-deep hover:underline"
              >
                View all
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            }
          >
            {recentRequests.loading ? (
              <div className="p-4">
                <LoadingBlock label="Loading recent requests" />
              </div>
            ) : recentRequests.error ? (
              <div className="p-4">
                <ErrorState message={recentRequests.error} onRetry={recentRequests.refetch} />
              </div>
            ) : (
              <RequestsTable requests={recentRequests.data?.data ?? []} compact />
            )}
          </Panel>

          <Panel
            title="Emergency requests by day"
            eyebrow="Last 14 days"
            action={<Badge tone="teal">Measured</Badge>}
          >
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">
                {formatNumber(
                  (summary.data?.requestsPerDay ?? []).reduce((sum, entry) => sum + entry.count, 0),
                )}
              </p>
              <p className="text-xs text-slate-500">requests raised in the last two weeks</p>
            </div>
            <div className="h-44 w-full">
              {chartData.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
                  No requests recorded in this period yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={28}
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <Tooltip
                      {...tooltipStyle}
                      formatter={(value) => [`${value} requests`, 'Raised']}
                    />
                    <Bar dataKey="count" fill="#0D9488" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <p className="mt-2 text-[10px] text-slate-400">
              Database-derived series. Economic impact reporting arrives with Phase 3 analytics — no
              downtime-cost figures are invented here.
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel
            title={isSupplier ? 'Incoming demand' : 'Supplier network'}
            eyebrow={isSupplier ? 'Requests near your stock' : 'Dealer directory'}
            action={
              <Badge tone="outline">{formatNumber(dealers.data?.pagination.total ?? 0)} dealers</Badge>
            }
          >
            {dealers.loading ? (
              <LoadingBlock label="Loading suppliers" />
            ) : dealers.error ? (
              <ErrorState message={dealers.error} onRetry={dealers.refetch} />
            ) : isSupplier ? (
              <IncomingDemandPanel requests={recentRequests.data?.data ?? []} />
            ) : (
              <SupplierNetworkPanel suppliers={dealers.data?.data ?? []} />
            )}
          </Panel>

          <Panel title="Recent activity" eyebrow="Audit trail">
            {activity.loading ? (
              <LoadingBlock label="Loading activity" />
            ) : activity.error ? (
              <ErrorState message={activity.error} onRetry={activity.refetch} />
            ) : (activity.data?.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No activity recorded for this organization yet.
              </p>
            ) : (
              <ActivityFeed events={activity.data?.data ?? []} />
            )}
          </Panel>

          <Panel title="Quick actions" eyebrow="Shortcuts">
            <QuickActions />
          </Panel>

          <Panel noPadding bodyClassName="p-3">
            <div className="flex items-start gap-2.5">
              <Wallet className="mt-0.5 size-3.5 shrink-0 text-amber-brand" aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-slate-500">
                All counts come from the PartPing database in real time. Supplier confirmations, AI
                extraction and map integration remain future phases; reservations only change through
                the transactional database functions.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
