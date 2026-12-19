import { useEffect, useRef, useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { notifications } from '../../data/demo'
import { useOutsideClick } from '../../hooks/useOutsideClick'
import { timeAgo } from '../../utils/format'
import { useNow } from '../../hooks/useNow'
import { cn } from '../../utils/cn'

export function NotificationsMenu() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(notifications)
  const ref = useRef<HTMLDivElement>(null)
  const now = useNow()

  const unread = items.filter((item) => !item.read).length

  useOutsideClick(ref, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const toneDot = {
    info: 'bg-teal-brand',
    warning: 'bg-amber-brand',
    critical: 'bg-critical',
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          'focus-ring relative flex size-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50',
          open && 'border-teal-brand ring-2 ring-teal-brand/20',
        )}
      >
        <Bell className="size-4" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-critical text-[9px] font-bold text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute top-full right-0 z-40 mt-1.5 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-md border border-slate-200 bg-white shadow-panel"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <p className="text-xs font-semibold text-navy-900">
              Notifications <span className="font-normal text-slate-400">· {unread} unread</span>
            </p>
            <button
              type="button"
              onClick={() => setItems((current) => current.map((item) => ({ ...item, read: true })))}
              disabled={unread === 0}
              className="focus-ring rounded-sm px-1.5 py-0.5 text-[11px] font-medium text-teal-deep hover:bg-teal-50 disabled:opacity-40"
            >
              Mark all read
            </button>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className="border-b border-slate-100 last:border-b-0">
                <div className="flex gap-2.5 px-3.5 py-2.5">
                  <span className={cn('mt-1 size-2 shrink-0 rounded-full', toneDot[item.tone])} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn('text-xs', item.read ? 'font-medium text-slate-600' : 'font-semibold text-navy-900')}>
                        {item.title}
                      </p>
                      {!item.read ? <Check className="size-3 shrink-0 text-teal-brand" aria-hidden="true" /> : null}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{item.detail}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{timeAgo(item.timestamp, now)}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-slate-100 bg-slate-50 px-3.5 py-2 text-[10px] text-slate-500">
            Notifications are simulated for this demonstration.
          </p>
        </div>
      ) : null}
    </div>
  )
}
