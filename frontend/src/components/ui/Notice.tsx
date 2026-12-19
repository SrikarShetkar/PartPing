import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

type Tone = 'info' | 'warning' | 'critical' | 'success'

const toneStyles: Record<Tone, string> = {
  info: 'border-slate-300 bg-slate-50 text-slate-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-deep',
  critical: 'border-red-200 bg-red-50 text-critical',
  success: 'border-teal-200 bg-teal-50 text-teal-deep',
}

const dotStyles: Record<Tone, string> = {
  info: 'bg-slate-400',
  warning: 'bg-amber-brand',
  critical: 'bg-critical',
  success: 'bg-teal-brand',
}

interface NoticeProps {
  tone?: Tone
  title?: string
  children: ReactNode
  action?: ReactNode
  className?: string
}

/**
 * Inline operational notice. Used for demo-data disclaimers, warnings and
 * non-blocking errors — never for fake success confirmations.
 */
export function Notice({ tone = 'info', title, children, action, className }: NoticeProps) {
  return (
    <div
      role={tone === 'critical' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col gap-2 rounded-md border px-3 py-2.5 text-xs sm:flex-row sm:items-start',
        toneStyles[tone],
        className,
      )}
    >
      <span className={cn('mt-0.5 size-2 shrink-0 rounded-full', dotStyles[tone])} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn('text-xs leading-relaxed', title && 'opacity-90')}>{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
