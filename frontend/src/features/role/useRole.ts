import { useContext } from 'react'
import { RoleContext, type RoleContextValue } from './RoleContext'

export function useRole(): RoleContextValue {
  const context = useContext(RoleContext)
  if (!context) {
    throw new Error('useRole must be used inside RoleProvider')
  }
  return context
}
