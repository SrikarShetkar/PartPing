const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/**
 * Full INR currency, e.g. ₹2,46,150. Use in tables where exact values matter.
 */
export function formatINR(value: number): string {
  return inr.format(value)
}

/**
 * Compact INR for dashboards: ₹5.72L, ₹1.02Cr. Falls back to the full format
 * below one lakh so small line items stay exact.
 */
export function formatINRCompact(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_00_00_000) {
    return `₹${(value / 1_00_00_000).toFixed(2)}Cr`
  }
  if (abs >= 1_00_000) {
    return `₹${(value / 1_00_000).toFixed(2)}L`
  }
  return inr.format(value)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value)
}

export function formatDecimal(value: number, digits = 1): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const delta = Math.max(0, now - new Date(iso).getTime())
  const minutes = Math.floor(delta / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

export function hoursRemaining(iso: string, now: number = Date.now()): number {
  return (new Date(iso).getTime() - now) / 3_600_000
}

export function formatDuration(hours: number): string {
  if (hours <= 0) return 'expired'
  const wholeHours = Math.floor(hours)
  const minutes = Math.round((hours - wholeHours) * 60)
  if (wholeHours >= 24) {
    const days = Math.floor(wholeHours / 24)
    return `${days}d ${wholeHours % 24}h`
  }
  if (minutes === 60) return `${wholeHours + 1}h`
  return minutes > 0 ? `${wholeHours}h ${minutes}m` : `${wholeHours}h`
}
