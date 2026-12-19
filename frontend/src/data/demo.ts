import type { NotificationItem, WeeklyImpact } from '../types'

/**
 * Small synthetic fragments that remain local to the frontend:
 *  - notifications: simulated, clearly labelled in the UI
 *  - weeklyImpact: illustrative series for the Phase 1 analytics screen
 *
 * All operational records (organizations, parts, inventory, requests, offers,
 * reservations, activity) come from the PartPing API in Phase 2.
 */

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString()

export const notifications: NotificationItem[] = [
  {
    id: 'N-1',
    title: 'Supplier confirmation pending',
    detail: 'Reservation RES-1207 is awaiting a response from Precision Component Supply.',
    tone: 'warning',
    timestamp: minutesAgo(35),
    read: false,
  },
  {
    id: 'N-2',
    title: 'Critical request open',
    detail: 'A critical request on the dashboard has offers ready to compare.',
    tone: 'critical',
    timestamp: minutesAgo(18),
    read: false,
  },
  {
    id: 'N-3',
    title: 'Inventory review',
    detail: 'Several inventory records have stale verification dates.',
    tone: 'info',
    timestamp: minutesAgo(120),
    read: true,
  },
]

export const weeklyImpact: WeeklyImpact[] = [
  { week: 'W40', requests: 12, fulfilled: 10, timeToMatchMin: 18, avoidedCost: 96_400, avoidedHours: 21 },
  { week: 'W41', requests: 15, fulfilled: 13, timeToMatchMin: 17, avoidedCost: 118_200, avoidedHours: 26 },
  { week: 'W42', requests: 13, fulfilled: 12, timeToMatchMin: 16, avoidedCost: 104_500, avoidedHours: 23 },
  { week: 'W43', requests: 16, fulfilled: 14, timeToMatchMin: 15, avoidedCost: 132_800, avoidedHours: 29 },
  { week: 'W44', requests: 14, fulfilled: 12, timeToMatchMin: 15, avoidedCost: 121_400, avoidedHours: 27 },
  { week: 'W45', requests: 18, fulfilled: 16, timeToMatchMin: 13, avoidedCost: 148_600, avoidedHours: 33 },
  { week: 'W46', requests: 17, fulfilled: 15, timeToMatchMin: 12, avoidedCost: 139_200, avoidedHours: 31 },
  { week: 'W47', requests: 19, fulfilled: 17, timeToMatchMin: 11, avoidedCost: 162_400, avoidedHours: 36 },
]

