import { CheckCircle2, FileSpreadsheet, XCircle } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { ErrorState } from '../ui/ErrorState'
import { LoadingBlock } from '../ui/Skeleton'
import { useApi } from '../../hooks/useApi'
import { importApi } from '../../services/api'
import type { ImportRecord } from '../../types/api'
import { formatDateTime, formatNumber } from '../../utils/format'
import { cn } from '../../utils/cn'

/** Import history served by GET /api/inventory/import/history. */
export function ImportHistoryList({ organizationId }: { organizationId: string | null }) {
  const history = useApi(
    () => importApi.history(organizationId ?? undefined),
    [organizationId],
  )

  if (history.loading) {
    return (
      <div className="p-4">
        <LoadingBlock label="Loading import history" />
      </div>
    )
  }
  if (history.error) {
    return (
      <div className="p-4">
        <ErrorState message={history.error} onRetry={history.refetch} />
      </div>
    )
  }

  const records: ImportRecord[] = history.data?.data ?? []
  if (records.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
        <p className="text-sm font-semibold text-navy-800">No imports recorded yet</p>
        <p className="mt-1 text-xs text-slate-500">
          Upload a CSV or XLSX file on the Import tab — completed imports appear here.
        </p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-slate-100">
      {records.map((record) => (
        <li key={record.id} className="flex items-start gap-3 px-4 py-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-white text-teal-brand shadow-card">
            <FileSpreadsheet className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-navy-900">{record.filename}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {formatDateTime(record.createdAt)} · {record.sourceType.toUpperCase()} ·{' '}
              {formatNumber(record.totalRows)} rows
            </p>
            {record.errorDetails.length > 0 ? (
              <p className="mt-0.5 truncate text-[10px] text-slate-400" title={record.errorDetails
                .map((detail) => `Row ${detail.row}: ${detail.reason}`)
                .join(' · ')}>
                {record.errorDetails.length} rejected row(s)
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge
              tone={record.status === 'completed' ? 'teal' : record.status === 'failed' ? 'red' : 'amber'}
            >
              {record.status}
            </Badge>
            <p
              className={cn(
                'flex items-center gap-1 text-[10px]',
                record.rejectedRows === 0 ? 'text-slate-400' : 'text-critical',
              )}
            >
              {record.rejectedRows === 0 ? (
                <CheckCircle2 className="size-3" aria-hidden="true" />
              ) : (
                <XCircle className="size-3" aria-hidden="true" />
              )}
              {formatNumber(record.successfulRows)} written · {formatNumber(record.rejectedRows)} rejected
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
