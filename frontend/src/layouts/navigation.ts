import type { DemoRole } from '../types'

export const navigation = [
  {
    id: 'dashboard',
    label: 'Command Center',
    to: '/dashboard',
    section: 'Operations',
    icon: 'LayoutDashboard',
    description: 'Live operational picture across plants',
  },
  {
    id: 'requests',
    label: 'Emergency Requests',
    to: '/requests',
    section: 'Operations',
    icon: 'Siren',
    description: 'Open downtime incidents',
  },
  {
    id: 'matches',
    label: 'Smart Matches',
    to: '/matches',
    section: 'Operations',
    icon: 'ScanSearch',
    description: 'Ranked supplier offers',
  },
  {
    id: 'inventory',
    label: 'Inventory Hub',
    to: '/inventory',
    section: 'Network',
    icon: 'Boxes',
    description: 'Normalized stock records',
  },
  {
    id: 'reservations',
    label: 'Reservations',
    to: '/reservations',
    section: 'Network',
    icon: 'CalendarClock',
    description: 'Stock holds and confirmations',
  },
  {
    id: 'analytics',
    label: 'Impact Analytics',
    to: '/analytics',
    section: 'Insights',
    icon: 'ChartColumn',
    description: 'Measured and estimated impact',
  },
  {
    id: 'settings',
    label: 'Settings',
    to: '/settings',
    section: 'System',
    icon: 'Settings',
    description: 'Workspace configuration',
  },
] as const

export type NavItem = (typeof navigation)[number]

export const roleOptions: Array<{
  id: DemoRole
  label: string
  description: string
}> = [
  {
    id: 'factory',
    label: 'Factory Operations',
    description: 'Raise requests, compare offers, reserve stock',
  },
  {
    id: 'supplier',
    label: 'Supplier Desk',
    description: 'View incoming demand and manage confirmations',
  },
]

export const routeMeta: Record<string, { label: string; parent?: { label: string; to: string } }> = {
  '/dashboard': { label: 'Command Center' },
  '/requests': { label: 'Emergency Requests' },
  '/requests/new': {
    label: 'New Emergency Request',
    parent: { label: 'Emergency Requests', to: '/requests' },
  },
  '/matches': { label: 'Smart Matches' },
  '/inventory': { label: 'Inventory Hub' },
  '/reservations': { label: 'Reservations' },
  '/analytics': { label: 'Impact Analytics' },
  '/settings': { label: 'Settings' },
}
