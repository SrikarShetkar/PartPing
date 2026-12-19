import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Copy, Info, Plus, TriangleAlert } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { Badge } from '../components/ui/Badge'
import { Notice } from '../components/ui/Notice'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingBlock } from '../components/ui/Skeleton'
import { MatchCard } from '../components/matches/MatchCard'
import { MatchMap } from '../components/matches/MatchMap'
import { CostFormulaBar } from '../components/matches/CostFormulaBar'
import { SupplierComparisonTable } from '../components/matches/SupplierComparisonTable'
import { useApi } from '../hooks/useApi'
import { requestsApi } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import { recalculateRanked } from '../features/matches/costEngine'
import { urgencyMeta } from '../features/requests/status'
import type { AssessedMatch, MatchReport, RankedMatch } from '../types/api'
import { formatINR } from '../utils/format'

const pinPositions = [
  { x: 40, y: 58 },
  { x: 58, y: 38 },
  { x: 68, y: 64 },
  { x: 84, y: 26 },
  { x: 22, y: 22 },
]

type TabId = 'exact' | 'alternatives' | 'incompatible'

export function MatchesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { selectedOrganizationId } = useOrganizations()
  const requestedId = searchParams.get('request')

  const requests = useApi(
    () =>
      requestsApi.list({
        requesterOrganizationId: selectedOrganizationId ?? undefined,
        pageSize: 50,
      }),
    [selectedOrganizationId],
  )

  const openRequests = (requests.data?.data ?? []).filter((request) =>
    ['open', 'matched', 'reserved'].includes(request.status),
  )
  const initialRequest = openRequests.find((request) => request.id === requestedId) ?? openRequests[0]
  const [requestId, setRequestId] = useState<string | null>(initialRequest?.id ?? null)
  const request = openRequests.find((entry) => entry.id === requestId) ?? initialRequest

  const matches = useApi(
    () =>
      request
        ? requestsApi.matches(request.id)
        : Promise.resolve({
            request: null,
            lossPerHour: 0,
            ranked: [],
            alternatives: [],
            insufficientStock: [],
            noDeliveryEstimate: [],
            incompatible: [],
            insufficientInformation: [],
            savingsBaselineTotal: null,
            assumptions: [],
          } as unknown as MatchReport),
    [request?.id],
  )

  const [tab, setTab] = useState<TabId>('exact')
  const [lossState, setLossState] = useState<{ requestId: string | null; value: number }>({
    requestId: null,
    value: 0,
  })
  const [reserveTarget, setReserveTarget] = useState<AssessedMatch | null>(null)
  const [copied, setCopied] = useState(false)

  const report = matches.data ?? null
  const lossPerHour =
    report && lossState.requestId === report.request?.id
      ? lossState.value
      : (report?.lossPerHour ?? 0)
  const setLoss = (value: number) =>
    setLossState({ requestId: report?.request?.id ?? null, value })

  // The slider recalculates the ranking locally with the same deterministic
  // formula and tie-breaks the backend uses — no refetch needed per slide.
  const ranked: RankedMatch[] = useMemo(() => {
    const serverRanked = report?.ranked ?? []
    if (!report?.request || serverRanked.length === 0) return serverRanked
    if (lossPerHour === report.lossPerHour) return serverRanked
    return recalculateRanked(serverRanked, report.request.quantity, lossPerHour)
  }, [report, lossPerHour])

  const alternatives = report?.alternatives ?? []
  const incompatible = report?.incompatible ?? []
  const insufficientInfo = report?.insufficientInformation ?? []
  const insufficientStock = report?.insufficientStock ?? []
  const noDeliveryEstimate = report?.noDeliveryEstimate ?? []

  const allMatches: Array<AssessedMatch | RankedMatch> = useMemo(
    () => [
      ...(report?.ranked ?? []),
      ...(report?.alternatives ?? []),
      ...(report?.incompatible ?? []),
      ...(report?.insufficientInformation ?? []),
    ],
    [report],
  )

  const pins = allMatches
    .map((match, index) => ({
      id: match.inventoryId,
      name: match.supplier.name,
      distanceKm: match.distanceKm ?? 0,
      tone:
        match.compatibility.classification === 'exact'
          ? ('exact' as const)
          : match.compatibility.classification === 'potential_alternative'
            ? ('alternative' as const)
            : ('incompatible' as const),
      ...pinPositions[index % pinPositions.length],
    }))
    .slice(0, 5)

  const bestRow = ranked[0] ?? null
  const best = bestRow?.economics
    ? {
        unitPrice: bestRow.unitPrice,
        deliveryCost: bestRow.economics.deliveryCost,
        delayHours: bestRow.economics.downtimeHours,
        total: bestRow.economics.totalEstimatedCost,
      }
    : null

  const selectRequest = (id: string) => {
    setRequestId(id)
    setLossState({ requestId: null, value: 0 })
    setReserveTarget(null)
    const next = openRequests.find((entry) => entry.id === id)
    if (next) setSearchParams({ request: next.id }, { replace: true })
  }

  const copyBrief = async () => {
    if (!reserveTarget || !report?.request) return
    const economics = reserveTarget.economics
    const text = [
      'PartPing reservation brief (DEMONSTRATION — not sent)',
      `Request: ${report.request.id} · ${report.request.requestedPartNumber}`,
      `Quantity: ${report.request.quantity}`,
      `Supplier: ${reserveTarget.supplier.name} (${reserveTarget.supplier.industrialArea})`,
      `Part: ${reserveTarget.part.manufacturer} ${reserveTarget.part.partNumber}`,
      `Unit price: ${formatINR(reserveTarget.unitPrice)} · Delivery: ${reserveTarget.delivery?.estimatedMinutes} min · ${formatINR(reserveTarget.delivery?.cost ?? 0)}`,
      `Production loss: ${formatINR(lossPerHour)}/hr`,
      economics ? `Total estimated cost: ${formatINR(economics.totalEstimatedCost)} (estimate)` : 'Total estimated cost: n/a (no delivery estimate)',
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  const groupCounts: Record<TabId, number> = {
    exact: ranked.length + insufficientStock.length + noDeliveryEstimate.length,
    alternatives: alternatives.length,
    incompatible: incompatible.length + insufficientInfo.length,
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Supplier ranking"
        title="Smart Matches"
        description="Nearby inventory for this request, classified by a deterministic compatibility engine and ranked by total downtime-adjusted cost. Variants are never treated as interchangeable."
        actions={
          <Link to="/requests/new">
            <Button icon={<Plus className="size-4" aria-hidden="true" />}>New request</Button>
          </Link>
        }
      />

      {requests.loading ? (
        <Panel noPadding bodyClassName="p-4">
          <LoadingBlock label="Loading requests" />
        </Panel>
      ) : requests.error ? (
        <Panel noPadding bodyClassName="p-4">
          <ErrorState
            title="Requests unavailable"
            message={requests.error}
            onRetry={requests.refetch}
          />
        </Panel>
      ) : openRequests.length === 0 ? (
        <Panel noPadding bodyClassName="p-4">
          <EmptyState
            title="No open requests to match"
            description="This organization has no open or matched requests. Create an emergency request first — matches appear here as soon as nearby organizations hold candidate stock."
            action={
              <Link to="/requests/new">
                <Button size="sm" variant="secondary">
                  Raise a new request
                </Button>
              </Link>
            }
          />
        </Panel>
      ) : (
        <>
          <Panel noPadding>
            <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <label htmlFor="match-request" className="shrink-0 text-xs font-semibold text-navy-800">
                  Request
                </label>
                <select
                  id="match-request"
                  value={request?.id ?? ''}
                  onChange={(event) => selectRequest(event.target.value)}
                  className="input-base max-w-xs"
                >
                  {openRequests.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.requestedPartNumber ?? 'Unspecified'} — {entry.urgency} ({entry.status})
                    </option>
                  ))}
                </select>
                {request ? (
                  <Badge tone={urgencyMeta[request.urgency].tone} dot={urgencyMeta[request.urgency].dot}>
                    {urgencyMeta[request.urgency].label}
                  </Badge>
                ) : null}
              </div>
              {request ? (
                <p className="text-[11px] text-slate-500">
                  {request.requesterName} · {request.quantity} pcs required ·{' '}
                  {formatINR(request.productionLossPerHour)}/hr
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4">
              {[
                ['Requested part', report?.request?.requestedPartNumber ?? request?.requestedPartNumber ?? '—', report?.request?.requestedCategory ?? ''],
                ['Quantity', report?.request ? `${report.request.quantity} pcs` : '—', 'from the request'],
                ['Production loss / hour', formatINR(lossPerHour), lossPerHour !== (report?.lossPerHour ?? 0) ? 'slider value' : 'request value'],
                ['Candidates found', String(allMatches.length), `${ranked.length} ranked · ${alternatives.length} alternatives`],
              ].map(([label, value, hint]) => (
                <div key={label} className="bg-white px-4 py-3">
                  <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
                  <p className="mt-1 truncate font-mono text-sm font-semibold text-navy-900">{value}</p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">{hint}</p>
                </div>
              ))}
            </div>
          </Panel>

          {matches.loading ? (
            <Panel noPadding bodyClassName="p-4">
              <LoadingBlock label="Classifying nearby inventory" />
            </Panel>
          ) : matches.error ? (
            <Panel noPadding bodyClassName="p-4">
              <ErrorState
                title="Matches unavailable"
                message={matches.error}
                onRetry={matches.refetch}
              />
            </Panel>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <div className="space-y-4 xl:col-span-2">
                <div className="panel p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="loss-slider" className="text-xs font-semibold text-navy-900">
                      Production loss per hour
                    </label>
                    <span className="rounded-sm bg-navy-900 px-2 py-1 font-mono text-xs font-semibold text-amber-brand tabular-nums">
                      {formatINR(lossPerHour)}/hr
                    </span>
                  </div>
                  <input
                    id="loss-slider"
                    type="range"
                    min={0}
                    max={200_000}
                    step={5_000}
                    value={lossPerHour}
                    onChange={(event) => setLoss(Number(event.target.value))}
                    className="mt-3 w-full"
                    aria-valuetext={`${formatINR(lossPerHour)} per hour`}
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                    <span>₹0 — unit price dominates</span>
                    <span>₹2,00,000 — delay dominates</span>
                  </div>
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                    The slider recalculates the ranking locally with the same formula the backend
                    uses. The production loss stored on the request is unaffected.
                  </p>
                </div>

                <CostFormulaBar
                  best={best}
                  quantity={report?.request?.quantity ?? request?.quantity ?? 1}
                  lossPerHour={lossPerHour}
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['exact', 'Exact matches'],
                      ['alternatives', 'Potential alternatives'],
                      ['incompatible', 'Incompatible / insufficient info'],
                    ] as Array<[TabId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      aria-pressed={tab === id}
                      className={
                        tab === id
                          ? 'focus-ring rounded-sm bg-navy-900 px-3 py-1.5 text-[11px] font-semibold text-white'
                          : 'focus-ring rounded-sm border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-slate-300'
                      }
                    >
                      {label}
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400 group-hover:text-slate-500">
                        {groupCounts[id]}
                      </span>
                    </button>
                  ))}
                </div>

                {tab === 'exact' ? (
                  <div className="space-y-3">
                    {ranked.length === 0 &&
                    insufficientStock.length === 0 &&
                    noDeliveryEstimate.length === 0 ? (
                      <EmptyState
                        title="No exact matches available"
                        description="No nearby organization currently holds free stock that satisfies the mandatory specifications. Check the alternatives tab — differences there need engineering approval."
                      />
                    ) : null}
                    {ranked.map((match) => (
                      <MatchCard
                        key={match.inventoryId}
                        match={match}
                        variant="ranked"
                        lossPerHour={lossPerHour}
                        requestedQuantity={report?.request?.quantity ?? 1}
                        onReserve={setReserveTarget}
                      />
                    ))}
                    {insufficientStock.map((match) => (
                      <MatchCard
                        key={match.inventoryId}
                        match={match}
                        variant="rejected"
                        lossPerHour={lossPerHour}
                        requestedQuantity={report?.request?.quantity ?? 1}
                      />
                    ))}
                    {noDeliveryEstimate.map((match) => (
                      <MatchCard
                        key={match.inventoryId}
                        match={match}
                        variant="rejected"
                        lossPerHour={lossPerHour}
                        requestedQuantity={report?.request?.quantity ?? 1}
                      />
                    ))}
                  </div>
                ) : null}

                {tab === 'alternatives' ? (
                  <div className="space-y-3">
                    <Notice tone="warning" title="Alternatives require engineering approval">
                      These candidates differ from the requested part in ways PartPing never assumes
                      are interchangeable. Costs are shown for information only — alternatives are
                      not ranked as procurement recommendations.
                    </Notice>
                    {alternatives.length === 0 ? (
                      <EmptyState
                        title="No potential alternatives"
                        description="No candidate came close enough to be worth an engineering review."
                      />
                    ) : (
                      alternatives.map((match) => (
                        <MatchCard
                          key={match.inventoryId}
                          match={match}
                          variant="alternative"
                          lossPerHour={lossPerHour}
                          requestedQuantity={report?.request?.quantity ?? 1}
                        />
                      ))
                    )}
                  </div>
                ) : null}

                {tab === 'incompatible' ? (
                  <div className="space-y-3">
                    {incompatible.length === 0 && insufficientInfo.length === 0 ? (
                      <EmptyState
                        title="Nothing excluded"
                        description="Every candidate found was either an exact match or a reviewable alternative."
                      />
                    ) : null}
                    {incompatible.map((match) => (
                      <MatchCard
                        key={match.inventoryId}
                        match={match}
                        variant="rejected"
                        lossPerHour={lossPerHour}
                        requestedQuantity={report?.request?.quantity ?? 1}
                      />
                    ))}
                    {insufficientInfo.map((match) => (
                      <MatchCard
                        key={match.inventoryId}
                        match={match}
                        variant="rejected"
                        lossPerHour={lossPerHour}
                        requestedQuantity={report?.request?.quantity ?? 1}
                      />
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="space-y-4">
                <MatchMap pins={pins} />

                <Panel eyebrow="Model" title="How ranking works">
                  <ol className="space-y-2.5">
                    {[
                      'Only exact matches with sufficient free stock are ranked — alternatives stay in a separate approval section.',
                      'Total = unit price × quantity + delivery cost + delay hours × loss per hour.',
                      'Tie-breaks: delivery time, straight-line distance, verified suppliers, fresher stock, exact part number.',
                      'Cheapest unit price is not always the cheapest outcome for the plant.',
                    ].map((item, index) => (
                      <li key={item} className="flex gap-2.5 text-[11px] leading-relaxed text-slate-600">
                        <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-semibold text-slate-600">
                          {index + 1}
                        </span>
                        {item}
                      </li>
                    ))}
                  </ol>
                  {(report?.assumptions ?? []).length > 0 ? (
                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                      {(report?.assumptions ?? []).map((note) => (
                        <p key={note} className="text-[10px] leading-relaxed text-slate-400">
                          {note}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </Panel>

                <Panel noPadding bodyClassName="p-3">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-teal-brand" aria-hidden="true" />
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      Reserve opens a non-binding brief. Creating a real hold is the supplier
                      confirmation workflow in Phase 5 — no stock is reserved from this screen.
                    </p>
                  </div>
                </Panel>
              </div>
            </div>
          )}

          <Panel
            eyebrow="Side by side"
            title="Supplier comparison"
            noPadding
            action={<Badge tone="outline">{ranked.length} ranked suppliers</Badge>}
          >
            <SupplierComparisonTable
              rows={ranked}
              lossPerHour={lossPerHour}
              onSelectReserve={(inventoryId) => {
                const target =
                  ranked.find((match) => match.inventoryId === inventoryId) ?? null
                setReserveTarget(target)
              }}
            />
          </Panel>
        </>
      )}

      <Modal
        open={reserveTarget !== null}
        onClose={() => {
          setReserveTarget(null)
          setCopied(false)
        }}
        eyebrow="Reservation brief"
        title={reserveTarget ? `Reserve from ${reserveTarget.supplier.name}` : 'Reserve stock'}
        width="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={copyBrief}
              icon={
                copied ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )
              }
            >
              {copied ? 'Brief copied' : 'Copy reservation brief'}
            </Button>
            <Button
              variant="primary"
              disabled
              title="Stock reservations require the supplier confirmation workflow in Phase 5"
            >
              Request reservation
            </Button>
          </>
        }
      >
        {reserveTarget && report?.request ? (
          <div className="space-y-3">
            <Notice tone="warning" title="No reservation is created yet">
              This brief is informational. It is not sent to the supplier and holds no stock. The
              transactional reservation workflow arrives in Phase 5.
            </Notice>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {[
                ['Part', `${reserveTarget.part.manufacturer} ${reserveTarget.part.partNumber}`],
                ['Quantity', String(report.request.quantity)],
                ['Unit price', formatINR(reserveTarget.unitPrice)],
                [
                  'Delivery',
                  reserveTarget.delivery
                    ? `${reserveTarget.delivery.estimatedMinutes} min · ${formatINR(reserveTarget.delivery.cost)}`
                    : 'No estimate',
                ],
                ['Supplier', reserveTarget.supplier.name],
                [
                  'Total est. cost',
                  reserveTarget.economics
                    ? formatINR(reserveTarget.economics.totalEstimatedCost)
                    : '—',
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="col-span-2 flex items-baseline justify-between gap-4 border-b border-slate-100 pb-2"
                >
                  <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
                  <dd className="text-right font-mono text-[11px] font-semibold text-navy-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
              <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              Estimates use labelled planning assumptions when suppliers have not quoted. Confirm
              price, tax and availability with the supplier before any real order.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
