import {
  BadgeCheck,
  Clock,
  Gauge,
  HelpCircle,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import type { AssessedMatch, RankedMatch } from '../../types/api'
import { Badge } from '../ui/Badge'
import { formatINR, formatINRCompact, formatNumber } from '../../utils/format'
import { cn } from '../../utils/cn'

const freshnessTone = (ageDays: number | null) => {
  if (ageDays === null) return { label: 'Never verified', tone: 'critical' as const }
  if (ageDays <= 14) return { label: `Verified ${ageDays}d ago`, tone: 'success' as const }
  if (ageDays <= 90) return { label: `Verified ${ageDays}d ago`, tone: 'warning' as const }
  return { label: `Stale · ${ageDays}d old`, tone: 'critical' as const }
}

function IndicatorBadge({ icon: Icon, label }: { icon: typeof Gauge; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-navy-900 px-1.5 py-0.5 text-[10px] font-semibold text-amber-brand">
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  )
}

function SpecComparison({ match }: { match: AssessedMatch }) {
  const comparisons = match.compatibility.fieldComparisons.filter(
    (entry) => entry.requested !== '—' || entry.candidate !== '—',
  )
  if (comparisons.length === 0) {
    return (
      <p className="text-[11px] leading-relaxed text-slate-500">
        No specification fields are defined for this category — the classification rests on the
        catalogue identity alone.
      </p>
    )
  }
  return (
    <div>
      <p className="eyebrow mb-1.5">Specification comparison</p>
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-sm border border-slate-200 bg-slate-100 sm:grid-cols-2 lg:grid-cols-3">
        {comparisons.map((entry) => (
          <div key={entry.field} className="bg-white px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
              {entry.status === 'match' ? (
                <BadgeCheck className="size-3 text-teal-brand" aria-hidden="true" />
              ) : entry.status === 'mismatch' ? (
                <XCircle className="size-3 text-critical" aria-hidden="true" />
              ) : entry.status === 'missing_on_candidate' ? (
                <HelpCircle className="size-3 text-amber-brand" aria-hidden="true" />
              ) : (
                <HelpCircle className="size-3 text-slate-300" aria-hidden="true" />
              )}
              {entry.label}
            </dt>
            <dd className="mt-1 flex items-baseline justify-between gap-2 font-mono text-[11px]">
              <span className="text-slate-500" title="Requested">
                {entry.requested}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                →
              </span>
              <span
                className={cn(
                  'font-semibold',
                  entry.status === 'match'
                    ? 'text-teal-deep'
                    : entry.status === 'mismatch'
                      ? 'text-critical'
                      : 'text-slate-600',
                )}
                title="Candidate"
              >
                {entry.candidate}
              </span>
            </dd>
            {entry.note ? (
              <p className="mt-1 text-[10px] leading-snug text-slate-500">{entry.note}</p>
            ) : null}
          </div>
        ))}
      </dl>
    </div>
  )
}

interface MatchCardProps {
  match: AssessedMatch | RankedMatch
  variant: 'ranked' | 'alternative' | 'rejected'
  lossPerHour: number
  requestedQuantity: number
  onReserve?: (match: AssessedMatch) => void
}

export function MatchCard({
  match,
  variant,
  lossPerHour,
  requestedQuantity,
  onReserve,
}: MatchCardProps) {
  const ranked = variant === 'ranked' ? (match as RankedMatch) : null
  const economics = ranked?.economics ?? match.economics
  const freshness = freshnessTone(match.stockAgeDays)
  const isExact = match.compatibility.classification === 'exact'

  return (
    <article
      className={cn(
        'rounded-md border bg-white shadow-card transition-colors',
        variant === 'ranked' && ranked?.rank === 1
          ? 'border-teal-brand/70 ring-1 ring-teal-brand/30'
          : 'border-slate-200',
        variant === 'rejected' && 'bg-slate-50/60',
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3',
          variant === 'rejected' && 'bg-slate-50/70',
        )}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {ranked ? (
              <span
                className={cn(
                  'flex size-5 items-center justify-center rounded-sm text-[10px] font-bold',
                  ranked.rank === 1 ? 'bg-teal-brand text-white' : 'bg-slate-100 text-slate-600',
                )}
                aria-label={`Rank ${ranked.rank}`}
              >
                {ranked.rank}
              </span>
            ) : null}
            <p className="text-sm font-semibold text-navy-900">{match.supplier.name}</p>
            {match.supplier.verificationStatus === 'verified' ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-deep"
                title="Verified organization"
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Verified
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400"
                title="Unverified organization"
              >
                <ShieldAlert className="size-3.5" aria-hidden="true" />
                Unverified
              </span>
            )}
            {ranked?.indicators.fastest ? (
              <IndicatorBadge icon={Clock} label="Fastest" />
            ) : null}
            {ranked?.indicators.lowestProcurementCost ? (
              <IndicatorBadge icon={Package} label="Lowest procurement cost" />
            ) : null}
            {ranked?.indicators.lowestTotalEconomicCost ? (
              <IndicatorBadge icon={TrendingDown} label="Lowest estimated economic cost" />
            ) : null}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
            <span className="font-mono font-semibold text-navy-800">
              {match.part.manufacturer} {match.part.partNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span>{match.part.partName}</span>
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge
            tone={isExact ? 'teal' : variant === 'alternative' ? 'amber' : 'neutral'}
            className="whitespace-nowrap"
          >
            {match.compatibility.classification === 'exact'
              ? 'Exact catalogue match'
              : match.compatibility.classification === 'potential_alternative'
                ? 'Potential alternative'
                : match.compatibility.classification === 'incompatible'
                  ? 'Incompatible'
                  : 'Insufficient information'}
          </Badge>
          <span className={cn('text-[10px]', freshness.tone === 'critical' ? 'text-critical' : 'text-slate-400')}>
            {freshness.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-4">
        {[
          {
            label: 'Free stock',
            value: `${formatNumber(match.availableQuantity)} ${match.part.unitOfMeasure ?? 'pcs'}`,
            hint: requestedQuantity > match.availableQuantity ? 'Below required qty' : 'Covers the request',
            danger: requestedQuantity > match.availableQuantity,
          },
          {
            label: 'Unit price',
            value: formatINR(match.unitPrice),
            hint: match.condition === 'new' ? 'New' : `Condition: ${match.condition}`,
          },
          {
            label: 'Distance',
            value: match.distanceKm !== null ? `${match.distanceKm} km` : 'Unknown',
            hint: match.distanceKm !== null ? 'Straight-line approx.' : 'No coordinates stored',
          },
          {
            label: 'Delivery estimate',
            value: match.delivery ? `${formatNumber(match.delivery.estimatedMinutes)} min` : 'None',
            hint: match.delivery
              ? match.delivery.source === 'supplier_offer'
                ? 'Supplier-provided'
                : 'Planning assumption'
              : 'Not estimated',
          },
        ].map((cell) => (
          <div key={cell.label} className="bg-white px-3 py-2.5">
            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
              {cell.label}
            </p>
            <p
              className={cn(
                'mt-0.5 font-mono text-xs font-semibold',
                cell.danger ? 'text-critical' : 'text-navy-900',
              )}
            >
              {cell.value}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">{cell.hint}</p>
          </div>
        ))}
      </div>

      <div className="space-y-3 px-4 py-3">
        <div className="flex items-start gap-2 rounded-sm bg-slate-50 px-3 py-2.5">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-slate-600">
            {match.compatibility.explanation}
            {match.compatibility.reasonCodes.length > 0 ? (
              <span className="mt-1 block font-mono text-[10px] text-slate-400">
                Reasons: {match.compatibility.reasonCodes.join(', ')}
              </span>
            ) : null}
          </p>
        </div>

        {economics ? (
          <div>
            <p className="eyebrow mb-1.5">Estimated economic cost</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Procurement', formatINR(economics.procurementCost)],
                ['Delivery', formatINR(economics.deliveryCost)],
                [
                  `Downtime (${economics.downtimeHours} h × ${formatINRCompact(lossPerHour)}/hr)`,
                  formatINR(economics.downtimeCost),
                ],
                ['Total estimate', formatINR(economics.totalEstimatedCost)],
              ].map(([label, value], index) => (
                <div key={label} className="rounded-sm border border-slate-200 px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-500">{label}</p>
                  <p
                    className={cn(
                      'font-mono text-xs font-semibold',
                      index === 3 ? 'text-teal-deep' : 'text-navy-900',
                    )}
                  >
                    {value}
                  </p>
                </div>
              ))}
            </div>
            {ranked && ranked.potentialSavings > 0 ? (
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                Potential saving vs. the costliest eligible option:{' '}
                <span className="font-semibold text-teal-deep">{formatINR(ranked.potentialSavings)}</span>{' '}
                (estimate — not a realized saving). Potential downtime reduction:{' '}
                {ranked.potentialDowntimeReductionHours} h.
              </p>
            ) : null}
          </div>
        ) : match.excludedFromRankingReason ? (
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-deep">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {match.excludedFromRankingReason.replace(/^[A-Z_]+:\s*/, '')}
          </p>
        ) : null}

        {match.compatibility.fieldComparisons.length > 0 ? (
          <SpecComparison match={match} />
        ) : null}

        {match.delivery?.source === 'planning_assumption' ? (
          <p className="text-[10px] leading-relaxed text-slate-400">{match.delivery.label}</p>
        ) : null}
      </div>

      {onReserve && variant === 'ranked' ? (
        <div className="border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            onClick={() => onReserve(match)}
            className="focus-ring rounded-sm px-2 py-1 text-[11px] font-semibold text-teal-deep hover:bg-teal-50"
          >
            Prepare reservation brief
          </button>
          <span className="ml-2 text-[10px] text-slate-400">
            Reservation workflow arrives in Phase 5 — no stock is held from this screen.
          </span>
        </div>
      ) : null}
    </article>
  )
}
