import { useEffect, useRef, useState } from 'react'
import { Building2, Check, ChevronDown, Factory, Wrench } from 'lucide-react'
import { useOrganizations } from '../../features/organizations/OrganizationContext'
import { useOutsideClick } from '../../hooks/useOutsideClick'
import { cn } from '../../utils/cn'
import type { OrganizationType } from '../../types/api'

const typeIcon: Record<OrganizationType, typeof Factory> = {
  factory: Factory,
  dealer: Building2,
  repair_shop: Wrench,
}

const typeLabel: Record<OrganizationType, string> = {
  factory: 'Factory',
  dealer: 'Dealer',
  repair_shop: 'Repair shop',
}

/**
 * Demonstration organization selector. Switching organizations changes the
 * workspace scope (requests, inventory, activity). This is NOT authentication.
 */
export function OrganizationSwitcher() {
  const { organizations, loading, error, selectedOrganization, selectedOrganizationId, setSelectedOrganizationId, reload } =
    useOrganizations()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useOutsideClick(ref, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch demonstration organization"
        disabled={loading}
        className={cn(
          'focus-ring flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60',
          open && 'border-teal-brand ring-2 ring-teal-brand/20',
        )}
      >
        <span className="flex size-5 shrink-0 items-center justify-center rounded-sm bg-navy-900 text-amber-brand">
          {selectedOrganization ? (
            (() => {
              const Icon = typeIcon[selectedOrganization.organizationType]
              return <Icon className="size-3" aria-hidden="true" />
            })()
          ) : (
            <Factory className="size-3" aria-hidden="true" />
          )}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block text-[10px] leading-none font-semibold tracking-wide text-slate-400 uppercase">
            Organization
          </span>
          <span className="mt-0.5 block max-w-[150px] truncate text-xs font-semibold text-navy-900">
            {loading ? 'Loading…' : selectedOrganization?.name ?? 'Not available'}
          </span>
        </span>
        <ChevronDown className={cn('size-3.5 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Demonstration organization"
          className="absolute top-full right-0 z-40 mt-1.5 max-h-96 w-80 overflow-y-auto rounded-md border border-slate-200 bg-white p-1.5 shadow-panel"
        >
          {error ? (
            <div className="px-2 py-3">
              <p className="text-xs font-semibold text-critical">Organizations unavailable</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{error}</p>
              <button
                type="button"
                onClick={reload}
                className="focus-ring mt-2 rounded-sm px-1.5 py-1 text-[11px] font-semibold text-teal-deep hover:bg-teal-50"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {organizations.map((organization) => {
                const Icon = typeIcon[organization.organizationType]
                const selected = organization.id === selectedOrganizationId
                return (
                  <button
                    key={organization.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedOrganizationId(organization.id)
                      setOpen(false)
                    }}
                    className={cn(
                      'focus-ring flex w-full items-start gap-2.5 rounded-sm px-2 py-2 text-left transition-colors hover:bg-slate-50',
                      selected && 'bg-slate-50',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm',
                        selected ? 'bg-navy-900 text-amber-brand' : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      <Icon className="size-3" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-navy-900">{organization.name}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                        {typeLabel[organization.organizationType]} · {organization.industrialArea}
                      </span>
                    </span>
                    {selected ? <Check className="mt-0.5 size-3.5 shrink-0 text-teal-brand" aria-hidden="true" /> : null}
                  </button>
                )
              })}
              <p className="mx-1 mt-1 border-t border-slate-100 px-1 pt-1.5 pb-0.5 text-[10px] leading-snug text-slate-400">
                Demonstration switch only — no authentication. Data is scoped client-side; the backend holds privileged access.
              </p>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
