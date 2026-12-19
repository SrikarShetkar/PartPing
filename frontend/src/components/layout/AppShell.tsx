import { useCallback, useState } from 'react'
import { Menu } from 'lucide-react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Breadcrumbs } from '../ui/Breadcrumbs'
import { RoleSwitcher } from './RoleSwitcher'
import { OrganizationSwitcher } from './OrganizationSwitcher'
import { NotificationsMenu } from './NotificationsMenu'
import { routeMeta } from '../../layouts/navigation'
import { cn } from '../../utils/cn'

interface AppShellProps {
  children?: React.ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('partping.sidebar-collapsed') === '1'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const meta = routeMeta[location.pathname] ?? { label: 'Not found' }
  const crumbs = meta.parent
    ? [{ label: meta.parent.label, to: meta.parent.to }, { label: meta.label }]
    : [{ label: meta.label }]

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value
      try {
        window.localStorage.setItem('partping.sidebar-collapsed', next ? '1' : '0')
      } catch {
        // Persistence is optional.
      }
      return next
    })
  }

  const closeMobile = useCallback(() => setMobileOpen(false), [])

  return (
    <div className="min-h-dvh bg-slate-100">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={closeMobile}
      />

      <div className={cn('flex min-h-dvh flex-col transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-[264px]')}>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="focus-ring flex size-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 lg:hidden"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>
            <Breadcrumbs crumbs={crumbs} />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-sm border border-teal-200 bg-teal-50 px-2 py-1 text-[10px] font-semibold tracking-wide text-teal-deep uppercase md:inline-flex">
              <span className="size-1.5 rounded-full bg-teal-brand" aria-hidden="true" />
              Demo workspace
            </span>
            <OrganizationSwitcher />
            <RoleSwitcher />
            <NotificationsMenu />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1440px]">{children ?? <Outlet />}</div>
        </main>

        <footer className="border-t border-slate-200 px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>PartPing · Spare-part discovery and exchange</p>
            <p className="tabular-nums">Seeded demonstration dataset · Frontend never accesses the database directly</p>
          </div>
        </footer>
      </div>
    </div>
  )
}
