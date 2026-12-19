import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, ChartColumn, ClipboardCheck, Plus } from 'lucide-react'

const quickActions = [
  { label: 'Raise emergency request', description: 'Capture a downtime incident', to: '/requests/new', icon: Plus, primary: true },
  { label: 'Import inventory', description: 'CSV or Excel stock export', to: '/inventory', icon: Boxes, primary: false },
  { label: 'Review normalization', description: 'Resolve flagged fields', to: '/inventory?tab=review', icon: ClipboardCheck, primary: false },
  { label: 'Open impact analytics', description: 'Downtime avoided', to: '/analytics', icon: ChartColumn, primary: false },
]

export function QuickActions() {
  return (
    <ul className="space-y-1.5">
      {quickActions.map((action) => {
        const Icon = action.icon
        return (
          <li key={action.to + action.label}>
            <Link
              to={action.to}
              className="focus-ring group flex items-center gap-2.5 rounded-md border border-slate-200 bg-white px-2.5 py-2 transition-colors hover:border-teal-brand/40 hover:bg-teal-50/40"
            >
              <span
                className={
                  action.primary
                    ? 'flex size-7 shrink-0 items-center justify-center rounded-sm bg-amber-brand/15 text-amber-deep'
                    : 'flex size-7 shrink-0 items-center justify-center rounded-sm bg-slate-100 text-slate-600'
                }
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] leading-tight font-semibold text-navy-900">{action.label}</span>
                <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500">{action.description}</span>
              </span>
              <ArrowRight
                className="size-3 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-deep"
                aria-hidden="true"
              />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
