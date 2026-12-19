import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../utils/cn'

interface StatCardProps {
  label: string
  value: string
  icon: LucideIcon
  hint?: ReactNode
  tone?: 'default' | 'amber' | 'teal' | 'red'
  badge?: ReactNode
  className?: string
}

const toneClasses = {
  default: 'bg-slate-100 text-navy-800',
  amber: 'bg-amber-50 text-amber-deep',
  teal: 'bg-teal-50 text-teal-deep',
  red: 'bg-red-50 text-critical',
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'default',
  badge,
  className,
}: StatCardProps) {
  return (
    <div className={cn('panel p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', toneClasses[tone])}>
          <Icon className="size-4" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-navy-900 tabular-nums">{value}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
        {badge}
      </div>
    </div>
  )
}
