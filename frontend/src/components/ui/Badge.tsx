import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

type Tone = 'neutral' | 'amber' | 'teal' | 'red' | 'navy' | 'outline'

const toneClasses: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  amber: 'bg-amber-50 text-amber-deep border-amber-200',
  teal: 'bg-teal-50 text-teal-deep border-teal-200',
  red: 'bg-red-50 text-critical border-red-200',
  navy: 'bg-navy-900 text-white border-navy-900',
  outline: 'bg-transparent text-slate-600 border-slate-300',
}

export interface BadgeProps {
  children: ReactNode
  tone?: Tone
  dot?: boolean
  className?: string
}

export function Badge({ children, tone = 'neutral', dot = false, className }: BadgeProps) {
  const dotColor: Record<Tone, string> = {
    neutral: 'bg-slate-400',
    amber: 'bg-amber-brand',
    teal: 'bg-teal-brand',
    red: 'bg-critical',
    navy: 'bg-amber-brand',
    outline: 'bg-slate-400',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {dot ? <span className={cn('size-1.5 rounded-full', dotColor[tone])} aria-hidden="true" /> : null}
      {children}
    </span>
  )
}
