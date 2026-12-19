import { useState } from 'react'
import { Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { Badge } from '../components/ui/Badge'
import { Tabs } from '../components/ui/Tabs'
import { Modal } from '../components/ui/Modal'
import { Notice } from '../components/ui/Notice'
import { Input, Select } from '../components/ui/Field'
import { Table, TBody, TD, TH, THead } from '../components/ui/Table'
import { Pagination } from '../components/ui/Pagination'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingBlock } from '../components/ui/Skeleton'
import { ImportWizard } from '../components/inventory/ImportWizard'
import { ImportHistoryList } from '../components/inventory/ImportHistoryList'
import { useApi } from '../hooks/useApi'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { inventoryApi, partsApi, ApiError } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import {
  conditionLabel,
  shortRef,
  sourceTypeLabel,
  stockStatusMeta,
} from '../features/requests/status'
import type { InventoryItem, PartCategory, StockCondition, StockStatus } from '../types/api'
import { formatDate, formatINR, formatNumber } from '../utils/format'
import { cn } from '../utils/cn'

type TabId = 'inventory' | 'import' | 'imports'

const PAGE_SIZE = 10
const STALE_DAYS = 90

const categoryOptions: Array<{ value: PartCategory; label: string }> = [
  { value: 'bearing', label: 'Bearings' },
  { value: 'sensor', label: 'Sensors' },
  { value: 'belt', label: 'Belts' },
  { value: 'valve', label: 'Valves' },
  { value: 'other', label: 'Other' },
]

const conditionOptions: Array<{ value: StockCondition; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'refurbished', label: 'Refurbished' },
  { value: 'used', label: 'Used' },
]

function isStale(date: string | null): boolean {
  if (!date) return true
  return Date.now() - new Date(date).getTime() > STALE_DAYS * 86_400_000
}

export function InventoryPage() {
  const { organizations, selectedOrganization, selectedOrganizationId } = useOrganizations()
  const [tab, setTab] = useState<TabId>('inventory')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [stockStatus, setStockStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [addOpen, setAddOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<InventoryItem | null>(null)
  const [removeResult, setRemoveResult] = useState<string | null>(null)

  const debouncedQuery = useDebouncedValue(query)

  const result = useApi(
    () =>
      inventoryApi.list({
        organizationId: selectedOrganizationId ?? undefined,
        search: debouncedQuery.trim().length > 0 ? debouncedQuery.trim() : undefined,
        category: category === 'all' ? undefined : (category as PartCategory),
        stockStatus: stockStatus === 'all' ? undefined : (stockStatus as StockStatus),
        page,
        pageSize: PAGE_SIZE,
      }),
    [selectedOrganizationId, debouncedQuery, category, stockStatus, page],
  )

  const items = result.data?.data ?? []
  const pagination = result.data?.pagination

  const openRemove = (item: InventoryItem) => {
    setRemoveTarget(item)
    setRemoveResult(null)
  }

  const confirmRemove = async () => {
    if (!removeTarget) return
    try {
      const response = await inventoryApi.remove(removeTarget.id)
      setRemoveResult(response.message)
      result.refetch()
    } catch (error) {
      setRemoveResult(
        error instanceof ApiError ? error.message : 'Could not remove the record. Try again.',
      )
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={selectedOrganization ? selectedOrganization.name : 'Stock intelligence'}
        title="Inventory Hub"
        description="Normalized stock records served by the PartPing database. Search, filter and manage inventory for the selected organization."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="size-4" aria-hidden="true" />}
            onClick={() => setAddOpen(true)}
          >
            Add inventory
          </Button>
        }
      />

      <Panel noPadding>
        <Tabs
          aria-label="Inventory sections"
          tabs={[
            { id: 'inventory', label: 'Inventory table' },
            { id: 'import', label: 'Import CSV / Excel' },
            { id: 'imports', label: 'Import history' },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as TabId)}
          className="px-2"
        />

        {tab === 'inventory' ? (
          <div>
            <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center">
              <div className="relative w-full lg:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="inventory-search" className="sr-only">
                  Search inventory
                </label>
                <input
                  id="inventory-search"
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(1)
                  }}
                  placeholder="Search part, brand or name"
                  className="input-base pl-8"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                <div className="relative">
                  <SlidersHorizontal
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <label htmlFor="category-filter" className="sr-only">
                    Category
                  </label>
                  <select
                    id="category-filter"
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value)
                      setPage(1)
                    }}
                    className="input-base w-40 pl-8"
                  >
                    <option value="all">All categories</option>
                    {categoryOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <label htmlFor="stock-filter" className="sr-only">
                  Stock status
                </label>
                <select
                  id="stock-filter"
                  value={stockStatus}
                  onChange={(event) => {
                    setStockStatus(event.target.value)
                    setPage(1)
                  }}
                  className="input-base w-40"
                >
                  <option value="all">All stock statuses</option>
                  <option value="in_stock">In stock</option>
                  <option value="low_stock">Low stock</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div className={cn(result.loading && 'p-4')}>
              {result.loading ? (
                <LoadingBlock label="Loading inventory" />
              ) : result.error ? (
                <div className="p-4">
                  <ErrorState
                    title="Inventory unavailable"
                    message={result.error}
                    onRetry={result.refetch}
                  />
                </div>
              ) : items.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-navy-800">No inventory records</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Nothing matches these filters for this organization yet. Add a record or adjust the
                    filters.
                  </p>
                </div>
              ) : (
                <Table fixed minWidth={980}>
                  <THead>
                    <tr>
                      <TH className="w-[26%]">Part</TH>
                      <TH className="w-[13%]">Category</TH>
                      <TH className="w-[13%] text-right">Stock (free / held)</TH>
                      <TH className="w-[11%] text-right">Unit price</TH>
                      <TH className="w-[10%]">Condition</TH>
                      <TH className="w-[12%]">Status</TH>
                      <TH className="w-[11%]">Verified</TH>
                      <TH className="w-[4%]" aria-label="Actions" />
                    </tr>
                  </THead>
                  <TBody>
                    {items.map((item) => {
                      const meta = stockStatusMeta[item.stockStatus]
                      const stale = isStale(item.lastVerifiedAt)
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <TD>
                            <p className="font-mono text-xs font-semibold text-navy-900">
                              {item.part.partNumber}
                            </p>
                            <p
                              className="mt-0.5 truncate text-[11px] text-slate-500"
                              title={item.part.partName}
                            >
                              {item.part.partName}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {shortRef(item.id)} · {item.part.manufacturer}
                            </p>
                          </TD>
                          <TD className="truncate text-xs capitalize">{item.part.category}</TD>
                          <TD className="text-right font-mono text-xs tabular-nums">
                            <span className={cn(item.quantityFree === 0 && 'text-critical')}>
                              {formatNumber(item.quantityAvailable)}
                            </span>
                            <span className="text-slate-400"> / {item.quantityReserved}</span>
                          </TD>
                          <TD className="text-right font-mono text-xs">
                            {item.unitPrice > 0 ? formatINR(item.unitPrice) : '—'}
                          </TD>
                          <TD className="text-xs">{conditionLabel[item.condition]}</TD>
                          <TD>
                            <Badge tone={meta.tone} dot={meta.dot} className="whitespace-nowrap">
                              {meta.label}
                            </Badge>
                          </TD>
                          <TD>
                            <p className={cn('text-xs', stale ? 'text-amber-deep' : 'text-slate-500')}>
                              {item.lastVerifiedAt ? formatDate(item.lastVerifiedAt) : 'Never'}
                            </p>
                            {stale ? (
                              <p className="mt-0.5 text-[10px] text-amber-deep/80">
                                Stale (&gt;{STALE_DAYS} days)
                              </p>
                            ) : (
                              <p className="mt-0.5 text-[10px] text-slate-400">
                                {sourceTypeLabel[item.sourceType]}
                              </p>
                            )}
                          </TD>
                          <TD>
                            <button
                              type="button"
                              onClick={() => openRemove(item)}
                              aria-label={`Remove or archive ${item.part.partNumber}`}
                              className="focus-ring flex size-7 items-center justify-center rounded-sm text-slate-400 transition-colors hover:bg-red-50 hover:text-critical"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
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
          </div>
        ) : null}

        {tab === 'import' ? (
          <div className="p-4">
            <ImportWizard />
          </div>
        ) : null}

        {tab === 'imports' ? (
          <div className="p-4">
            <ImportHistoryList organizationId={selectedOrganizationId} />
          </div>
        ) : null}
      </Panel>

      <AddInventoryModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        organizations={organizations.map((organization) => ({
          id: organization.id,
          name: organization.name,
        }))}
        defaultOrganizationId={selectedOrganizationId ?? ''}
        onCreated={() => {
          setAddOpen(false)
          setPage(1)
          result.refetch()
        }}
      />

      <Modal
        open={removeTarget !== null}
        onClose={() => {
          setRemoveTarget(null)
          setRemoveResult(null)
        }}
        eyebrow="Safe removal"
        title={removeTarget ? `Remove ${removeTarget.part.partNumber}` : 'Remove record'}
        width="sm"
        footer={
          removeResult ? (
            <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
              Close
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmRemove}>
                Remove record
              </Button>
            </>
          )
        }
      >
        {removeTarget && !removeResult ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-slate-600">
              {removeTarget.part.partNumber} at {removeTarget.organizationName} —{' '}
              {removeTarget.quantityAvailable} on hand, {removeTarget.quantityReserved} reserved.
            </p>
            <Notice tone="warning" title="Records with reservations are archived, not deleted">
              Deleting would break reservation history, so PartPing archives those instead. Records
              without any reservation are deleted permanently.
            </Notice>
          </div>
        ) : null}
        {removeResult ? (
          <Notice tone="success" title="Done">
            {removeResult}
          </Notice>
        ) : null}
      </Modal>
    </div>
  )
}

interface AddInventoryModalProps {
  open: boolean
  onClose: () => void
  organizations: Array<{ id: string; name: string }>
  defaultOrganizationId: string
  onCreated: () => void
}

function AddInventoryModal({
  open,
  onClose,
  organizations,
  defaultOrganizationId,
  onCreated,
}: AddInventoryModalProps) {
  const [organizationId, setOrganizationId] = useState(defaultOrganizationId)
  const [partQuery, setPartQuery] = useState('')
  const [selectedPart, setSelectedPart] = useState<{ id: string; label: string } | null>(null)
  const [quantity, setQuantity] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  const [condition, setCondition] = useState<StockCondition>('new')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const debouncedPartQuery = useDebouncedValue(partQuery)
  const parts = useApi(
    () =>
      partsApi.list({
        search: debouncedPartQuery.trim().length > 0 ? debouncedPartQuery.trim() : undefined,
        pageSize: 8,
      }),
    [debouncedPartQuery],
  )

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setFieldErrors({})

    const nextErrors: Record<string, string> = {}
    if (!organizationId) nextErrors.organizationId = 'Select an organization.'
    if (!selectedPart) nextErrors.partId = 'Pick a part from the catalog.'
    if (!/^\d+$/.test(quantity) || Number(quantity) < 0) {
      nextErrors.quantityAvailable = 'Enter a whole number of 0 or more.'
    }
    if (unitPrice.trim().length === 0 || Number(unitPrice) < 0) {
      nextErrors.unitPrice = 'Enter a price of 0 or more.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    setSubmitting(true)
    const part = selectedPart
    if (!part) {
      setSubmitting(false)
      return
    }
    try {
      await inventoryApi.create({
        organizationId,
        partId: part.id,
        quantityAvailable: Number(quantity),
        unitPrice: Number(unitPrice),
        condition,
        sourceType: 'manual',
        lastVerifiedAt: new Date().toISOString(),
      })
      setPartQuery('')
      setSelectedPart(null)
      setQuantity('')
      setUnitPrice('')
      onCreated()
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        const mapped: Record<string, string> = {}
        for (const detail of err.details as Array<{ path: string; message: string }>) {
          mapped[detail.path] = detail.message
        }
        setFieldErrors(mapped)
      }
      setError(err instanceof ApiError ? err.message : 'Could not save the record.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Manual entry"
      title="Add inventory record"
      width="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="add-inventory-form"
            disabled={submitting}
          >
            {submitting ? 'Saving…' : 'Save record'}
          </Button>
        </>
      }
    >
      <form id="add-inventory-form" onSubmit={submit} noValidate className="space-y-3">
        {error ? (
          <Notice tone="critical" title="The record was not saved">
            {error}
          </Notice>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Organization"
            value={organizationId}
            onChange={(event) => setOrganizationId(event.target.value)}
            error={fieldErrors.organizationId}
          >
            <option value="">Select an organization</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </Select>
          <div>
            <label htmlFor="part-picker" className="label-base">
              Part search
            </label>
            <input
              id="part-picker"
              type="search"
              value={partQuery}
              onChange={(event) => setPartQuery(event.target.value)}
              placeholder="e.g. 6205, E2E, B-52"
              className="input-base"
            />
            {fieldErrors.partId ? (
              <p className="mt-1.5 text-xs font-medium text-critical" role="alert">
                {fieldErrors.partId}
              </p>
            ) : null}
            {selectedPart ? (
              <p className="mt-1.5 text-[11px] font-medium text-teal-deep">
                Selected: {selectedPart.label}
              </p>
            ) : null}
          </div>
        </div>

        <div className="max-h-44 overflow-y-auto rounded-md border border-slate-200">
          {parts.loading ? (
            <p className="px-3 py-4 text-center text-xs text-slate-400">Searching the catalog…</p>
          ) : parts.error ? (
            <div className="p-2">
              <ErrorState message={parts.error} onRetry={parts.refetch} />
            </div>
          ) : (parts.data?.data ?? []).length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-400">
              No catalog parts match. Parts are created by the catalog API.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {(parts.data?.data ?? []).map((part) => (
                <li key={part.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPart({
                        id: part.id,
                        label: `${part.partNumber} — ${part.partName}`,
                      })
                    }
                    className={cn(
                      'focus-ring flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50',
                      selectedPart?.id === part.id && 'bg-teal-50',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-mono font-semibold text-navy-900">
                        {part.partNumber}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                        {part.partName} · {part.manufacturer}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400 capitalize">
                      {part.category}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Quantity available"
            type="number"
            min={0}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            error={fieldErrors.quantityAvailable}
          />
          <Input
            label="Unit price (INR)"
            type="number"
            min={0}
            value={unitPrice}
            onChange={(event) => setUnitPrice(event.target.value)}
            error={fieldErrors.unitPrice}
          />
          <Select
            label="Condition"
            value={condition}
            onChange={(event) => setCondition(event.target.value as StockCondition)}
          >
            {conditionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <Notice tone="info">
          The record is written to the inventory table immediately. Stock status is derived from the
          quantity (0 = out of stock, 1–2 = low stock).
        </Notice>
      </form>
    </Modal>
  )
}
