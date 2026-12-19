import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../services/api'

interface ApiEntry<T> {
  key: string
  data: T | null
  error: string | null
}

export interface ApiResult<T> {
  data: T | null
  error: string | null
  loading: boolean
  refetch: () => void
}

/**
 * Minimal data-fetching hook with loading, error and retry semantics.
 * `deps` controls when the fetcher re-runs, mirroring useEffect dependencies.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[]): ApiResult<T> {
  const [tick, setTick] = useState(0)
  const [entry, setEntry] = useState<ApiEntry<T> | null>(null)

  // Computed per render — deps arrays are tiny, so serialization is cheap and
  // gives the effect a stable primitive to key off.
  const key = JSON.stringify([tick, ...deps])
  const current = entry?.key === key ? entry : null
  const loading = current === null

  useEffect(() => {
    let cancelled = false
    fetcher()
      .then((data) => {
        if (!cancelled) setEntry({ key, data, error: null })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message =
          error instanceof ApiError ? error.message : 'Unexpected error while loading data.'
        setEntry({ key, data: null, error: message })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key already encodes the caller deps
  }, [key])

  const refetch = useCallback(() => setTick((value) => value + 1), [])

  return { data: current?.data ?? null, error: current?.error ?? null, loading, refetch }
}
