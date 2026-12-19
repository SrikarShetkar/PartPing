import { cn } from '../../utils/cn'

interface ProgressBarProps {
  value: number
  max?: number
  tone?: 'amber' | 'teal' | 'red' | 'slate'
  label?: string
  className?: string
}

const tones = {
  amber: 'bg-amber-brand',
  teal: 'bg-teal-brand',
  red: 'bg-critical',
  slate: 'bg-slate-400',
}

export function ProgressBar({ value, max = 100, tone = 'teal', label, className }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={cn('w-full', className)} aria-hidden={label ? undefined : true}>
      {label ? <p className="sr-only">{label}</p> : null}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={cn('h-full rounded-full', tones[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
