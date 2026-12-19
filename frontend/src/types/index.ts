export interface NotificationItem {
  id: string
  title: string
  detail: string
  tone: 'info' | 'warning' | 'critical'
  timestamp: string
  read: boolean
}

export interface WeeklyImpact {
  week: string
  requests: number
  fulfilled: number
  timeToMatchMin: number
  avoidedCost: number
  avoidedHours: number
}

export type DemoRole = 'factory' | 'supplier'
