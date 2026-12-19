import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  Boxes,
  CalendarClock,
  ChartColumn,
  ChevronsLeft,
  LayoutDashboard,
  ScanSearch,
  Settings,
  Siren,
  type LucideIcon,
} from 'lucide-react'
import { navigation } from '../../layouts/navigation'
import { PartPingLogo } from '../logo/PartPingLogo'
import { cn } from '../../utils/cn'

const icons: Record<string, LucideIcon> = {
  LayoutDashboard,
  Siren,
  ScanSearch,
  Boxes,
  CalendarClock,
  ChartColumn,
  Settings,
}

interface SidebarProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    onCloseMobile()
  }, [pathname, onCloseMobile])

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-navy-950/60 backdrop-blur-[2px] transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        aria-hidden="true"
        onClick={onCloseMobile}
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-dvh flex-col border-r border-white/5 bg-navy-900 transition-[width,transform] duration-200 ease-out',
          collapsed ? 'w-[72px]' : 'w-[264px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
        aria-label="Primary navigation"
      >
        <div className={cn('flex h-16 items-center', collapsed ? 'justify-center px-0' : 'px-4')}>
          <NavLink
            to="/dashboard"
            aria-label="PartPing — Command Center"
            className="focus-ring-dark rounded-md"
          >
            <PartPingLogo variant="light" showWordmark={!collapsed} />
          </NavLink>
        </div>

        <nav className="scroll-thin flex-1 overflow-y-auto px-2 pb-4" aria-label="Workspace">
          {['Operations', 'Network', 'Insights', 'System'].map((section) => (
            <div key={section} className="mt-4 first:mt-2">
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" aria-hidden="true" />
              ) : (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                  {section}
                </p>
              )}
              <ul className="space-y-0.5">
                {navigation
                  .filter((item) => item.section === section)
                  .map((item) => {
                    const Icon = icons[item.icon]
                    const active = pathname === item.to || pathname.startsWith(`${item.to}/`)
                    return (
                      <li key={item.id}>
                        <NavLink
                          to={item.to}
                          title={collapsed ? item.label : undefined}
                          aria-current={active ? 'page' : undefined}
                          onMouseEnter={() => setHovered(item.id)}
                          onMouseLeave={() => setHovered(null)}
                          className={cn(
                            'focus-ring-dark group relative flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                            collapsed && 'justify-center px-0',
                            active
                              ? 'bg-white/[0.07] text-white'
                              : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100',
                          )}
                        >
                          {active ? (
                            <span
                              className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-amber-brand"
                              aria-hidden="true"
                            />
                          ) : null}
                          <Icon
                            className={cn(
                              'size-4 shrink-0 transition-colors',
                              active ? 'text-amber-brand' : 'text-slate-500 group-hover:text-slate-300',
                              hovered === item.id && !active && 'text-slate-200',
                            )}
                            aria-hidden="true"
                          />
                          {collapsed ? (
                            <span className="sr-only">{item.label}</span>
                          ) : (
                            <span className="truncate">{item.label}</span>
                          )}
                        </NavLink>
                      </li>
                    )
                  })}
              </ul>
            </div>
          ))}
        </nav>

        {/* System status area */}
        <div className={cn('border-t border-white/5 p-3', collapsed && 'px-2')}>
          {collapsed ? (
            <div className="flex justify-center py-1" title="All systems operational — demo environment">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-brand opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-teal-brand" />
              </span>
            </div>
          ) : (
            <div className="rounded-md border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-teal-brand" aria-hidden="true" />
                <p className="text-[11px] font-semibold text-slate-200">All systems operational</p>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Demo environment · Database-backed API
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'focus-ring-dark mt-2 hidden w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-300 lg:flex',
              collapsed && 'justify-center px-0',
            )}
          >
            <ChevronsLeft
              className={cn('size-3.5 transition-transform', collapsed && 'rotate-180')}
              aria-hidden="true"
            />
            {collapsed ? null : 'Collapse navigation'}
          </button>
          {!collapsed ? (
            <p className="mt-2 px-2 text-[10px] tracking-wide text-slate-600">v0.2.0 · Phase 2</p>
          ) : null}
        </div>
      </aside>
    </>
  )
}
