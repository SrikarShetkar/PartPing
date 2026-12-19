import { useEffect, useState } from 'react'

/**
 * Returns a timestamp that refreshes on an interval, for expiry countdowns.
 * The interval stops when the document is hidden to avoid needless work.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])

  return now
}
