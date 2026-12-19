/* eslint-disable react-refresh/only-export-components -- context and hook are intentionally co-located, like RoleContext */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { organizationsApi } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Organization } from '../../types/api'

interface OrganizationContextValue {
  organizations: Organization[]
  loading: boolean
  error: string | null
  reload: () => void
  selectedOrganization: Organization | null
  selectedOrganizationId: string | null
  setSelectedOrganizationId: (id: string) => void
}

const STORAGE_KEY = 'partping.demo-organization'

const OrganizationContext = createContext<OrganizationContextValue | null>(null)

function readStoredOrganizationId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Demonstration organization selection. This is NOT authentication or
 * authorization — any client can switch organizations. Real identity is
 * future scope; the backend holds the privileged database credentials.
 */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [storedId, setStoredId] = useState<string | null>(readStoredOrganizationId)
  const { data, error, loading, refetch } = useApi(
    () => organizationsApi.list({ pageSize: 100 }),
    [],
  )

  const organizations = useMemo(() => data?.data ?? [], [data])

  const selectedOrganization = useMemo(() => {
    if (storedId && organizations.some((organization) => organization.id === storedId)) {
      return organizations.find((organization) => organization.id === storedId) ?? null
    }
    return (
      organizations.find((organization) => organization.organizationType === 'factory') ??
      organizations[0] ??
      null
    )
  }, [organizations, storedId])

  const setSelectedOrganizationId = useCallback((id: string) => {
    setStoredId(id)
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {
      // Persistence is optional.
    }
  }, [])

  const value = useMemo<OrganizationContextValue>(
    () => ({
      organizations,
      loading,
      error,
      reload: refetch,
      selectedOrganization,
      selectedOrganizationId: selectedOrganization?.id ?? null,
      setSelectedOrganizationId,
    }),
    [organizations, loading, error, refetch, selectedOrganization, setSelectedOrganizationId],
  )

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}

export function useOrganizations(): OrganizationContextValue {
  const context = useContext(OrganizationContext)
  if (!context) {
    throw new Error('useOrganizations must be used inside OrganizationProvider')
  }
  return context
}
