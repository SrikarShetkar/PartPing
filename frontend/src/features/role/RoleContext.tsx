/* eslint-disable react-refresh/only-export-components -- context and provider are intentionally co-located */
import { createContext, useEffect, useState, type ReactNode } from 'react'
import type { DemoRole } from '../../types'

export interface RoleContextValue {
  role: DemoRole
  setRole: (role: DemoRole) => void
  isSupplier: boolean
}

export const RoleContext = createContext<RoleContextValue | null>(null)

const STORAGE_KEY = 'partping.demo-role'

function readStoredRole(): DemoRole {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored === 'supplier' ? 'supplier' : 'factory'
  } catch {
    return 'factory'
  }
}

/**
 * Demonstration role switcher. This is presentation state only — it is not
 * authentication and grants no access. Phase 2 introduces real identity.
 */
export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<DemoRole>(readStoredRole)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, role)
    } catch {
      // Storage can be unavailable in private contexts; the switch still works.
    }
  }, [role])

  const value: RoleContextValue = {
    role,
    setRole,
    isSupplier: role === 'supplier',
  }

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>
}
