import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './Button'
import { formatNumber } from '../../utils/format'

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5">
      <p className="text-[11px] text-slate-500 tabular-nums">
        {total === 0
          ? 'No records'
          : `${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)}`}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          icon={<ChevronLeft className="size-3.5" aria-hidden="true" />}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <span className="sr-only sm:not-sr-only">Previous</span>
        </Button>
        <span className="text-[11px] text-slate-500 tabular-nums">
          Page {page} / {totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          trailingIcon={<ChevronRight className="size-3.5" aria-hidden="true" />}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <span className="sr-only sm:not-sr-only">Next</span>
        </Button>
      </div>
    </div>
  )
}
