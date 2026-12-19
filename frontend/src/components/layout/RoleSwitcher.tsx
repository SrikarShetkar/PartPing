import { useEffect, useRef, useState } from 'react'
import { Building2, Check, ChevronDown, UserRound } from 'lucide-react'
import { roleOptions } from '../../layouts/navigation'
import { useRole } from '../../features/role/useRole'
import { useOutsideClick } from '../../hooks/useOutsideClick'
import { cn } from '../../utils/cn'

/**
 * Demonstration role switcher. Switching roles only changes the demo
 * workspace view — it is not authentication or authorization.
 */
export function RoleSwitcher() {
  const { role, setRole } = useRole()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = roleOptions.find((option) => option.id === role) ?? roleOptions[0]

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
        aria-label="Switch demonstration role"
        className={cn(
          'focus-ring flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50',
          open && 'border-teal-brand ring-2 ring-teal-brand/20',
        )}
      >
        <span className="flex size-5 items-center justify-center rounded-sm bg-navy-900 text-amber-brand">
          <UserRound className="size-3" aria-hidden="true" />
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block text-[10px] leading-none font-semibold tracking-wide text-slate-400 uppercase">
            Viewing as
          </span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-navy-900">
            {current.label}
          </span>
        </span>
        <ChevronDown className={cn('size-3.5 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Demonstration role"
          className="absolute top-full right-0 z-40 mt-1.5 w-72 rounded-md border border-slate-200 bg-white p-1.5 shadow-panel"
        >
          {roleOptions.map((option) => {
            const selected = option.id === role
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  setRole(option.id)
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
                  {option.id === 'factory' ? (
                    <Building2 className="size-3" aria-hidden="true" />
                  ) : (
                    <UserRound className="size-3" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-navy-900">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                    {option.description}
                  </span>
                </span>
                {selected ? <Check className="mt-0.5 size-3.5 shrink-0 text-teal-brand" aria-hidden="true" /> : null}
              </button>
            )
          })}
          <p className="mx-1 mt-1 border-t border-slate-100 px-1 pt-1.5 pb-0.5 text-[10px] leading-snug text-slate-400">
            Demonstration switch only — no authentication or access control.
          </p>
        </div>
      ) : null}
    </div>
  )
}
