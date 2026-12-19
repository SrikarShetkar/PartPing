import { Link } from 'react-router-dom'
import type { ActivityEvent } from '../../types/api'
import { actionMeta } from '../../features/activity/actionMeta'
import { timeAgo } from '../../utils/format'
import { useNow } from '../../hooks/useNow'
import { cn } from '../../utils/cn'

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  const now = useNow(60_000)

  return (
    <ol className="relative space-y-0">
      {events.map((event, index) => {
        const meta = actionMeta[event.action] ?? { label: event.action, tone: 'bg-slate-400' }
        const detail =
          typeof event.metadata.part_number === 'string'
            ? event.metadata.part_number
            : typeof event.metadata.quantity === 'number'
              ? `${event.metadata.quantity} unit${event.metadata.quantity === 1 ? '' : 's'}`
              : event.organizationName
        return (
          <li key={event.id} className="relative flex gap-2.5 pb-4 last:pb-0">
            {index < events.length - 1 ? (
              <span
                className="absolute top-3.5 bottom-0 left-[3px] w-px bg-slate-200"
                aria-hidden="true"
              />
            ) : null}
            <span
              className={cn('relative z-10 mt-1 size-[7px] shrink-0 rounded-full ring-2 ring-white', meta.tone)}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs leading-relaxed text-navy-800">
                {meta.label} — <span className="font-medium">{detail}</span>
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">{timeAgo(event.createdAt, now)}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function SupplierNetworkPanel({
  suppliers,
}: {
  suppliers: Array<{
    id: string
    name: string
    industrialArea: string
    verificationStatus: 'verified' | 'unverified'
  }>
}) {
  return (
    <ul className="divide-y divide-slate-100">
      {suppliers.map((supplier) => (
        <li key={supplier.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-navy-900">{supplier.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{supplier.industrialArea}</p>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold',
              supplier.verificationStatus === 'verified'
                ? 'border-teal-200 bg-teal-50 text-teal-deep'
                : 'border-slate-200 bg-slate-50 text-slate-500',
            )}
          >
            {supplier.verificationStatus === 'verified' ? 'Verified' : 'Unverified'}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function IncomingDemandPanel({
  requests,
}: {
  requests: Array<{
    id: string
    requestedPartNumber: string | null
    quantity: number
    requesterName: string
  }>
}) {
  return (
    <ul className="divide-y divide-slate-100">
      {requests.map((request) => (
        <li key={request.id} className="py-2.5 first:pt-0 last:pb-0">
          <Link to={`/matches?request=${request.id}`} className="focus-ring block rounded-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-navy-900">
                {request.requestedPartNumber ?? 'Unspecified part'}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                ×{request.quantity}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">{request.requesterName}</p>
          </Link>
        </li>
      ))}
      <li className="pt-2.5">
        <p className="text-[10px] leading-relaxed text-slate-400">
          Responding to demand requires the supplier confirmation workflows in Phase 5.
        </p>
      </li>
    </ul>
  )
}
