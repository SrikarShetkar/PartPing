import { MapPin, TriangleAlert } from 'lucide-react'
import { cn } from '../../utils/cn'

interface MapPinData {
  id: string
  name: string
  distanceKm: number
  tone: 'exact' | 'alternative' | 'incompatible'
  x: number
  y: number
}

const toneClasses = {
  exact: 'bg-teal-brand text-white',
  alternative: 'bg-amber-brand text-navy-950',
  incompatible: 'bg-critical text-white',
}

/**
 * Schematic network view, not a map. Leaflet/OpenStreetMap integration is a
 * later phase; this container shows relative supplier positions and distance
 * so the reserve flow has geographic context today.
 */
export function MatchMap({ pins }: { pins: MapPinData[] }) {
  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
        <p className="text-[11px] font-semibold text-navy-900">Supplier positions</p>
        <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
          Schematic
        </span>
      </div>

      <div
        className="relative h-48"
        style={{
          backgroundImage:
            'linear-gradient(#eef2f7 1px, transparent 1px), linear-gradient(90deg, #eef2f7 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
        role="img"
        aria-label={`Schematic supplier positions: ${pins.map((pin) => `${pin.name} ${pin.distanceKm} km`).join(', ')}`}
      >
        <div className="absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-200" aria-hidden="true" />
        <div className="absolute top-1/2 left-1/2 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-slate-200" aria-hidden="true" />

        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="flex flex-col items-center">
            <span className="flex size-5 items-center justify-center rounded-full bg-navy-900 ring-4 ring-navy-900/10">
              <MapPin className="size-3 text-amber-brand" aria-hidden="true" />
            </span>
            <span className="mt-1 rounded-sm bg-navy-900 px-1.5 py-0.5 text-[9px] font-semibold text-white whitespace-nowrap">
              Pune Plant
            </span>
          </div>
        </div>

        {pins.map((pin, index) => (
          <div
            key={pin.id}
            className="absolute"
            style={{ left: `${pin.x}%`, top: `${pin.y}%`, transform: 'translate(-50%, -50%)' }}
            title={`${pin.name} — ${pin.distanceKm} km`}
          >
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full text-[9px] font-bold ring-2 ring-white',
                toneClasses[pin.tone],
              )}
              aria-hidden="true"
            >
              {index + 1}
            </span>
          </div>
        ))}

        <div className="absolute right-2 bottom-2 flex items-center gap-1.5 rounded-sm bg-white/90 px-1.5 py-1 text-[9px] text-slate-500">
          <TriangleAlert className="size-2.5 text-amber-brand" aria-hidden="true" />
          Leaflet integration — Phase 4
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-x-3 gap-y-1 border-t border-slate-100 px-3 py-2 sm:grid-cols-2">
        {pins.map((pin, index) => (
          <li key={pin.id} className="flex items-center gap-1.5 text-[10px] text-slate-600">
            <span
              className={cn(
                'flex size-3.5 shrink-0 items-center justify-center rounded-full text-[8px] font-bold',
                toneClasses[pin.tone],
              )}
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="truncate">{pin.name}</span>
            <span className="ml-auto shrink-0 text-slate-400">{pin.distanceKm} km</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-slate-100 px-3 py-1.5 text-[9px] text-slate-400">
        Numbered positions are illustrative; distances are straight-line demo values.
      </p>
    </div>
  )
}
