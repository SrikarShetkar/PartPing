/**
 * Downtime-aware economic optimization.
 *
 *   total estimated economic cost =
 *       (unit price × requested quantity)     — procurement
 *     + delivery cost                          — transportation
 *     + (delay hours × production loss / hour) — estimated downtime
 *
 * All figures are ESTIMATES. Potential savings are differences between
 * estimates, never realized savings. Ranking is deterministic with documented
 * tie-breaks.
 */

export interface EconomicBreakdown {
  procurementCost: number
  deliveryCost: number
  downtimeHours: number
  downtimeCost: number
  totalEstimatedCost: number
}

export interface EconomicsInput {
  unitPrice: number
  quantity: number
  deliveryCost: number
  deliveryMinutes: number
  lossPerHour: number
}

export function computeEconomics(input: EconomicsInput): EconomicBreakdown {
  const round2 = (value: number) => Math.round(value * 100) / 100
  const procurementCost = round2(input.unitPrice * input.quantity)
  const downtimeHours = round2(input.deliveryMinutes / 60)
  const downtimeCost = round2(downtimeHours * input.lossPerHour)
  return {
    procurementCost,
    deliveryCost: round2(input.deliveryCost),
    downtimeHours,
    downtimeCost,
    totalEstimatedCost: round2(procurementCost + input.deliveryCost + downtimeCost),
  }
}

export interface RankableCandidate {
  id: string
  economics: EconomicBreakdown
  deliveryMinutes: number | null
  distanceKm: number | null
  supplierVerified: boolean
  stockVerifiedAt: string | null
  partNumberMatch: boolean
}

export interface RankedCandidate<T extends RankableCandidate> {
  candidate: T
  rank: number
  potentialSavings: number | null
  potentialDowntimeReductionHours: number | null
}

/**
 * Deterministic ranking with documented tie-breaking rules, applied in order:
 *  1. lower total estimated economic cost
 *  2. lower delivery time
 *  3. shorter straight-line distance
 *  4. verified supplier before unverified
 *  5. fresher stock verification (lastVerifiedAt descending)
 *  6. exact part-number match before partial
 *  7. stable candidate id
 */
export function rankEligible<T extends RankableCandidate>(candidates: T[]): RankedCandidate<T>[] {
  const sorted = [...candidates].sort((a, b) => {
    const byTotal = a.economics.totalEstimatedCost - b.economics.totalEstimatedCost
    if (Math.abs(byTotal) > 0.005) return byTotal
    if (a.deliveryMinutes !== null && b.deliveryMinutes !== null && a.deliveryMinutes !== b.deliveryMinutes) {
      return a.deliveryMinutes - b.deliveryMinutes
    }
    if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm
    }
    if (a.supplierVerified !== b.supplierVerified) return a.supplierVerified ? -1 : 1
    const aVerifiedAt = a.stockVerifiedAt ? Date.parse(a.stockVerifiedAt) : 0
    const bVerifiedAt = b.stockVerifiedAt ? Date.parse(b.stockVerifiedAt) : 0
    if (aVerifiedAt !== bVerifiedAt) return bVerifiedAt - aVerifiedAt
    if (a.partNumberMatch !== b.partNumberMatch) return a.partNumberMatch ? -1 : 1
    return a.id.localeCompare(b.id)
  })

  if (sorted.length === 0) return []

  // Baseline for "potential savings": the most expensive eligible option
  // among the ranked set — i.e. what you would otherwise pay if you picked
  // the costliest supplier with sufficient stock.
  const baselineTotal = Math.max(...sorted.map((entry) => entry.economics.totalEstimatedCost))
  const baselineDelay = Math.max(...sorted.map((entry) => entry.economics.downtimeHours))

  return sorted.map((candidate, index) => ({
    candidate,
    rank: index + 1,
    potentialSavings: Math.round((baselineTotal - candidate.economics.totalEstimatedCost) * 100) / 100,
    potentialDowntimeReductionHours:
      Math.round((baselineDelay - candidate.economics.downtimeHours) * 100) / 100,
  }))
}

/** Straight-line distance between two coordinates, in kilometres. */
export function haversineKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(to.latitude - from.latitude)
  const dLng = toRad(to.longitude - from.longitude)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.sin(dLng / 2) ** 2
  return Math.round(earthRadiusKm * 2 * Math.asin(Math.sqrt(a)) * 10) / 10
}
