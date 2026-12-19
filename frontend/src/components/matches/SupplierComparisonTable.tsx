import { BadgeCheck, Clock, Package } from 'lucide-react'
import type { RankedMatch } from '../../types/api'
import { Table, TBody, TD, TH, THead } from '../ui/Table'
import { formatINR, formatINRCompact, formatNumber } from '../../utils/format'
import { cn } from '../../utils/cn'

interface SupplierComparisonTableProps {
  rows: RankedMatch[]
  lossPerHour: number
  onSelectReserve: (inventoryId: string) => void
}

/** Side-by-side economics for the ranked, technically eligible suppliers. */
export function SupplierComparisonTable({
  rows,
  lossPerHour,
  onSelectReserve,
}: SupplierComparisonTableProps) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
        <p className="text-sm font-semibold text-navy-800">No ranked suppliers</p>
        <p className="mt-1 text-xs text-slate-500">
          Only exact matches with sufficient free stock and a delivery estimate are ranked.
          Alternatives appear in their own section pending engineering approval.
        </p>
      </div>
    )
  }

  return (
    <Table fixed minWidth={1120}>
      <THead>
        <tr>
          <TH className="w-[4%]">#</TH>
          <TH className="w-[18%]">Supplier</TH>
          <TH className="w-[14%]">Part</TH>
          <TH className="w-[7%] text-right">Free</TH>
          <TH className="w-[10%] text-right">Unit price</TH>
          <TH className="w-[9%] text-right">Delivery</TH>
          <TH className="w-[9%] text-right">Delivery cost</TH>
          <TH className="w-[10%] text-right">Downtime cost</TH>
          <TH className="w-[9%] text-right">Total estimate</TH>
          <TH className="w-[10%]" />
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => {
          const economics = row.economics
          return (
            <tr
              key={row.inventoryId}
              className={cn('transition-colors hover:bg-slate-50/70', row.rank === 1 && 'bg-teal-50/50')}
            >
              <TD>
                <span
                  className={cn(
                    'flex size-5 items-center justify-center rounded-sm text-[10px] font-bold',
                    row.rank === 1 ? 'bg-teal-brand text-white' : 'bg-slate-100 text-slate-600',
                  )}
                  aria-label={`Rank ${row.rank}`}
                >
                  {row.rank}
                </span>
              </TD>
              <TD>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                  {row.rank === 1 ? <BadgeCheck className="size-3.5 text-teal-brand" aria-hidden="true" /> : null}
                  {row.supplier.name}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {row.supplier.industrialArea}
                  {row.distanceKm !== null ? ` · ${row.distanceKm} km (approx.)` : ''}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1">
                  {row.indicators.fastest ? (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-navy-700">
                      <Clock className="size-2.5" aria-hidden="true" /> Fastest
                    </span>
                  ) : null}
                  {row.indicators.lowestProcurementCost ? (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-navy-700">
                      <Package className="size-2.5" aria-hidden="true" /> Cheapest parts
                    </span>
                  ) : null}
                </p>
              </TD>
              <TD>
                <p className="font-mono text-[11px] font-semibold text-navy-800">
                  {row.part.partNumber}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">{row.part.manufacturer}</p>
              </TD>
              <TD className="text-right font-mono text-xs">{formatNumber(row.availableQuantity)}</TD>
              <TD className="text-right font-mono text-xs">{formatINR(row.unitPrice)}</TD>
              <TD className="text-right font-mono text-xs">
                {formatNumber(row.delivery?.estimatedMinutes ?? 0)} min
                {row.delivery?.source === 'planning_assumption' ? (
                  <span className="block text-[9px] text-slate-400" title={row.delivery.label}>
                    assumed
                  </span>
                ) : null}
              </TD>
              <TD className="text-right font-mono text-xs">{formatINR(economics?.deliveryCost ?? 0)}</TD>
              <TD className="text-right font-mono text-xs text-slate-600">
                {formatINRCompact(economics?.downtimeCost ?? 0)}
              </TD>
              <TD
                className={cn('text-right font-mono text-xs font-semibold', row.rank === 1 && 'text-teal-deep')}
              >
                {formatINR(economics?.totalEstimatedCost ?? 0)}
              </TD>
              <TD>
                <button
                  type="button"
                  onClick={() => onSelectReserve(row.inventoryId)}
                  className="focus-ring rounded-sm px-2 py-1 text-[11px] font-semibold text-teal-deep hover:bg-teal-50"
                >
                  Reserve
                </button>
              </TD>
            </tr>
          )
        })}
      </TBody>
      <tfoot>
        <tr>
          <td colSpan={10} className="px-4 py-2 text-[10px] text-slate-400">
            Downtime cost = delivery estimate × {formatINRCompact(lossPerHour)}/hr. Totals
            recalculate when the production-loss slider changes; only exact matches with enough
            free stock are ranked.
          </td>
        </tr>
      </tfoot>
    </Table>
  )
}
