import { formatINR, formatINRCompact } from '../../utils/format'

interface CostFormulaBarProps {
  best: { unitPrice: number; deliveryCost: number; delayHours: number; total: number } | null
  quantity: number
  lossPerHour: number
}

/**
 * Shows the exact arithmetic used for the leading offer, so the ranking is
 * auditable rather than a black box.
 */
export function CostFormulaBar({ best, quantity, lossPerHour }: CostFormulaBarProps) {
  if (!best) {
    return (
      <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
        Total estimated cost = (unit price × quantity) + delivery cost + delay hours × production loss
        per hour. No ranked offer is loaded for this request yet.
      </div>
    )
  }

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
      <p className="eyebrow mb-1.5">Ranking formula · leading offer</p>
      <p className="font-mono text-[11px] leading-relaxed text-navy-800 sm:text-xs">
        {formatINR(best.unitPrice)} × {quantity} + {formatINR(best.deliveryCost)} +{' '}
        {best.delayHours.toFixed(1)} h × {formatINRCompact(lossPerHour)}
        <span className="mx-1.5 text-slate-400">=</span>
        <span className="font-semibold text-teal-deep">{formatINR(best.total)}</span>
      </p>
      <p className="mt-1.5 text-[10px] text-slate-500">
        Delay hours equal the supplier&apos;s quoted delivery time — the line is assumed to stay down
        until the part arrives. Demonstration model, not a supplier commitment.
      </p>
    </div>
  )
}
