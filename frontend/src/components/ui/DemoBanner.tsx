import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface DemoBannerProps {
  children?: ReactNode
  className?: string
}

/**
 * Persistent disclosure that the workspace is running on synthetic data.
 * Shown at the top of every data page in Phase 1.
 */
export function DemoBanner({ children, className }: DemoBannerProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-deep',
        className,
      )}
      role="note"
    >
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <span className="size-1.5 rounded-full bg-amber-brand" aria-hidden="true" />
        Demonstration data
      </span>
      <span className="text-amber-deep/80">
        {children ??
          'Synthetic records and estimates only — not live backend results or supplier commitments.'}
      </span>
    </div>
  )
}
