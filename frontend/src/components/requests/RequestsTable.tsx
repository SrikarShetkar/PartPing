import { Link } from 'react-router-dom'
import { ArrowUpRight, CircleAlert } from 'lucide-react'
import type { EmergencyRequest } from '../../types/api'
import { Badge } from '../ui/Badge'
import { EmptyState } from '../ui/EmptyState'
import { Table, TBody, TD, TH, THead } from '../ui/Table'
import { requestStatusMeta, urgencyMeta, shortRef } from '../../features/requests/status'
import { formatINRCompact, timeAgo } from '../../utils/format'
import { useNow } from '../../hooks/useNow'

interface RequestsTableProps {
  requests: EmergencyRequest[]
  compact?: boolean
  emptyTitle?: string
  emptyDescription?: string
}

export function RequestsTable({
  requests,
  compact = false,
  emptyTitle,
  emptyDescription,
}: RequestsTableProps) {
  const now = useNow(60_000)

  if (requests.length === 0) {
    return (
      <EmptyState
        compact
        icon={<CircleAlert className="size-4" aria-hidden="true" />}
        title={emptyTitle ?? 'No emergency requests'}
        description={
          emptyDescription ??
            'No requests match the current filters. Adjust the filters or raise a new emergency request.'
        }
      />
    )
  }

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden sm:block">
        <Table fixed minWidth={compact ? 560 : 840}>
          <THead>
            <tr>
              <TH className={compact ? 'w-[38%]' : 'w-[30%]'}>Request</TH>
              <TH className={compact ? 'w-[24%]' : 'w-[18%]'}>Part</TH>
              <TH className="w-[13%]">Urgency</TH>
              <TH className="w-[15%]">Status</TH>
              {!compact ? <TH className="w-[12%] text-right">Loss / hour</TH> : null}
              {!compact ? <TH className="w-[12%] text-right">Raised</TH> : null}
              <TH className="w-[8%]" aria-label="Open matches" />
            </tr>
          </THead>
          <TBody>
            {requests.map((request) => {
              const status = requestStatusMeta[request.status]
              const urgency = urgencyMeta[request.urgency]
              return (
                <tr key={request.id} className="group transition-colors hover:bg-slate-50/70">
                  <TD>
                    <Link
                      to={`/matches?request=${request.id}`}
                      className="focus-ring block rounded-sm"
                    >
                      <span className="block font-mono text-[11px] text-slate-500">
                        {shortRef(request.id)}
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] font-semibold text-navy-900 group-hover:text-teal-deep">
                        {request.requestedPartNumber ?? 'Unspecified part'}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                        {request.requesterName}
                        {compact ? ` · ${timeAgo(request.createdAt, now)}` : ''}
                      </span>
                    </Link>
                  </TD>
                  <TD>
                    <span className="block truncate font-mono text-xs font-medium text-navy-800">
                      {request.requestedPartNumber ?? '—'}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {request.requestedCategory ?? 'Uncategorized'}
                    </span>
                  </TD>
                  <TD>
                    <Badge tone={urgency.tone} dot={urgency.dot}>
                      {urgency.label}
                    </Badge>
                  </TD>
                  <TD>
                    <Badge tone={status.tone} dot={status.dot}>
                      {status.label}
                    </Badge>
                  </TD>
                  {!compact ? (
                    <TD className="text-right font-mono text-xs tabular-nums">
                      {formatINRCompact(request.productionLossPerHour)}
                    </TD>
                  ) : null}
                  {!compact ? (
                    <TD className="text-right text-xs whitespace-nowrap text-slate-500">
                      {timeAgo(request.createdAt, now)}
                    </TD>
                  ) : null}
                  <TD>
                    <Link
                      to={`/matches?request=${request.id}`}
                      aria-label={`Open matches for ${shortRef(request.id)}`}
                      className="focus-ring flex size-7 items-center justify-center rounded-sm text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-teal-deep"
                    >
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </TD>
                </tr>
              )
            })}
          </TBody>
        </Table>
      </div>

      {/* Mobile card list */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {requests.map((request) => {
          const status = requestStatusMeta[request.status]
          const urgency = urgencyMeta[request.urgency]
          return (
            <li key={request.id}>
              <Link
                to={`/matches?request=${request.id}`}
                className="focus-ring block px-4 py-3 hover:bg-slate-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-slate-500">{shortRef(request.id)}</span>
                  <span className="text-[10px] text-slate-400">{timeAgo(request.createdAt, now)}</span>
                </div>
                <p className="mt-1 text-[13px] leading-snug font-semibold text-navy-900">
                  {request.requestedPartNumber ?? 'Unspecified part'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {request.requesterName} · {request.quantity} pcs ·{' '}
                  {formatINRCompact(request.productionLossPerHour)}/hr
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={urgency.tone} dot={urgency.dot}>
                    {urgency.label}
                  </Badge>
                  <Badge tone={status.tone} dot={status.dot}>
                    {status.label}
                  </Badge>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
