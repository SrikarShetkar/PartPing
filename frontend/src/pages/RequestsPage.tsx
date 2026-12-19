import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { Tabs } from '../components/ui/Tabs'
import { Pagination } from '../components/ui/Pagination'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingBlock } from '../components/ui/Skeleton'
import { RequestsTable } from '../components/requests/RequestsTable'
import { useApi } from '../hooks/useApi'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { requestsApi } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import type { RequestStatus } from '../types/api'
import { cn } from '../utils/cn'

type FilterId = 'all' | 'open' | 'matched' | 'reserved' | 'fulfilled' | 'cancelled' | 'closed'

const statusFilters: Array<{ id: FilterId; label: string; statuses?: RequestStatus[] }> = [
  { id: 'all', label: 'All requests' },
  { id: 'open', label: 'Open', statuses: ['open'] },
  { id: 'matched', label: 'Matched', statuses: ['matched'] },
  { id: 'reserved', label: 'Reserved', statuses: ['reserved'] },
  { id: 'fulfilled', label: 'Fulfilled', statuses: ['fulfilled'] },
  { id: 'closed', label: 'Cancelled', statuses: ['cancelled'] },
]

const PAGE_SIZE = 10

export function RequestsPage() {
  const { selectedOrganization, selectedOrganizationId } = useOrganizations()
  const [filter, setFilter] = useState<FilterId>('all')
  const [query, setQuery] = useState('')
  const [urgency, setUrgency] = useState('all')
  const [page, setPage] = useState(1)

  const debouncedQuery = useDebouncedValue(query)
  const status = statusFilters.find((option) => option.id === filter)?.statuses?.[0]

  const result = useApi(
    () =>
      requestsApi.list({
        requesterOrganizationId: selectedOrganizationId ?? undefined,
        status,
        urgency: urgency === 'all' ? undefined : (urgency as 'normal' | 'high' | 'critical'),
        search: debouncedQuery.trim().length > 0 ? debouncedQuery.trim() : undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    [selectedOrganizationId, status, urgency, debouncedQuery, page],
  )

  const requests = result.data?.data ?? []
  const pagination = result.data?.pagination

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Downtime intake"
        title="Emergency Requests"
        description={`Structured downtime incidents${selectedOrganization ? ` raised by ${selectedOrganization.name}` : ''}. Matching uses these fields to rank suppliers, and every change is stored in the PartPing database.`}
        actions={
          <Link to="/requests/new">
            <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />}>
              New emergency request
            </Button>
          </Link>
        }
      />

      <Panel noPadding>
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="request-search" className="sr-only">
              Search requests
            </label>
            <input
              id="request-search"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Search part or description"
              className="input-base pl-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="urgency-filter" className="sr-only">
              Filter by urgency
            </label>
            <div className="relative">
              <SlidersHorizontal
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="urgency-filter"
                value={urgency}
                onChange={(event) => {
                  setUrgency(event.target.value)
                  setPage(1)
                }}
                className="input-base w-40 pl-8"
              >
                <option value="all">All urgencies</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="normal">Standard</option>
              </select>
            </div>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="size-3.5" aria-hidden="true" />}
              disabled={requests.length === 0}
              onClick={() => {
                const header = 'id,part_number,category,quantity,urgency,status,loss_per_hour,created_at\n'
                const rows = requests
                  .map(
                    (request) =>
                      `${request.id},${request.requestedPartNumber ?? ''},${request.requestedCategory ?? ''},${request.quantity},${request.urgency},${request.status},${request.productionLossPerHour},${request.createdAt}`,
                  )
                  .join('\n')
                const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
                const url = URL.createObjectURL(blob)
                const anchor = document.createElement('a')
                anchor.href = url
                anchor.download = 'partping-requests.csv'
                anchor.click()
                URL.revokeObjectURL(url)
              }}
            >
              Export view CSV
            </Button>
          </div>
        </div>

        <Tabs
          aria-label="Filter requests by status"
          tabs={statusFilters.map((option) => ({
            id: option.id,
            label: option.label,
            count: undefined,
          }))}
          activeId={filter}
          onChange={(id) => {
            setFilter(id as FilterId)
            setPage(1)
          }}
          className="px-2"
        />

        <div className={cn(result.loading && 'p-4')}>
          {result.loading ? (
            <LoadingBlock label="Loading requests" />
          ) : result.error ? (
            <div className="p-4">
              <ErrorState
                title="Requests unavailable"
                message={result.error}
                onRetry={result.refetch}
              />
            </div>
          ) : (
            <RequestsTable
              requests={requests}
              emptyTitle={
                debouncedQuery.trim().length > 0 || filter !== 'all' || urgency !== 'all'
                  ? 'No requests match these filters'
                  : 'No emergency requests yet'
              }
              emptyDescription={
                debouncedQuery.trim().length > 0 || filter !== 'all' || urgency !== 'all'
                  ? 'Try clearing the search or choosing a different filter.'
                  : 'Raise the first emergency request for this organization.'
              }
            />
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
      </Panel>
    </div>
  )
}
