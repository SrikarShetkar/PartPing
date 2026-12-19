import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

interface PanelProps {
  children: ReactNode
  className?: string
  title?: string
  eyebrow?: string
  action?: ReactNode
  bodyClassName?: string
  noPadding?: boolean
}

/**
 * Standard workspace surface: white card, hairline border, restrained shadow.
 */
export function Panel({
  children,
  className,
  title,
  eyebrow,
  action,
  bodyClassName,
  noPadding = false,
}: PanelProps) {
  const hasHeader = Boolean(title || eyebrow || action)

  return (
    <section className={cn('panel', className)}>
      {hasHeader ? (
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow mb-0.5">{eyebrow}</p> : null}
            {title ? (
              <h2 className="truncate text-sm font-semibold text-navy-900">{title}</h2>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn(!noPadding && 'p-4', bodyClassName)}>{children}</div>
    </section>
  )
}
