import { cn } from '../../utils/cn'

interface PartPingLogoProps {
  variant?: 'dark' | 'light'
  className?: string
  showWordmark?: boolean
}

/**
 * Geometric PartPing mark: a hexagonal fastener outline (industrial component)
 * with a location pin core and a discovery ping arc. Drawn as pure SVG so it
 * stays crisp at any size.
 */
export function PartPingLogo({
  variant = 'dark',
  className,
  showWordmark = true,
}: PartPingLogoProps) {
  const mark = (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="PartPing logo"
      className={cn('size-8 shrink-0', className)}
    >
      <path
        d="M20 3.5 34.3 11.75v16.5L20 36.5 5.7 28.25v-16.5L20 3.5Z"
        fill={variant === 'light' ? 'rgba(255,255,255,0.04)' : '#F1F5F9'}
        stroke={variant === 'light' ? '#F59E0B' : '#101C2B'}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="4.2" fill="#0D9488" />
      <circle cx="20" cy="20" r="1.6" fill="#101C2B" />
      <path
        d="M26.5 13.5a9 9 0 0 1 2.6 6.5"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M30.5 9.5a14.5 14.5 0 0 1 4.2 10.5"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2.5 4"
        opacity="0.7"
      />
    </svg>
  )

  if (!showWordmark) return mark

  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      {mark}
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-[15px] font-semibold tracking-tight',
            variant === 'light' ? 'text-white' : 'text-navy-900',
          )}
        >
          Part<span className="text-amber-brand">Ping</span>
        </span>
        <span
          className={cn(
            'mt-0.5 text-[8.5px] font-semibold tracking-[0.22em] uppercase',
            variant === 'light' ? 'text-slate-400' : 'text-slate-500',
          )}
        >
          Spare part network
        </span>
      </span>
    </span>
  )
}
