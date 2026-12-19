import { cn } from '../../utils/cn'

interface TabsProps {
  tabs: Array<{ id: string; label: string; count?: number; tone?: 'amber' | 'red' | 'teal' }>
  activeId: string
  onChange: (id: string) => void
  'aria-label'?: string
  className?: string
}

/**
 * Segmented tab strip used for status filters. Counts are real counts of the
 * currently filtered demo records, not decorative numbers.
 */
export function Tabs({ tabs, activeId, onChange, className, ...rest }: TabsProps) {
  return (
    <div
      className={cn('scroll-thin flex gap-1 overflow-x-auto border-b border-slate-200', className)}
      role="tablist"
      aria-label={rest['aria-label']}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'focus-ring -mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition-colors',
              active
                ? 'border-amber-brand text-navy-900'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-navy-800',
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' ? (
              <span
                className={cn(
                  'rounded-sm px-1.5 py-0.5 text-[10px] leading-none font-semibold',
                  active ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600',
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
