export interface CostBreakdown {
  unitCost: number
  deliveryCost: number
  delayHours: number
  delayCost: number
  total: number
}

export interface RankedOffer<T> {
  offer: T
  cost: CostBreakdown
  rank: number
}

export interface CostInput {
  unitPrice: number
  deliveryCost: number
  deliveryHours: number
}

/**
 * Phase 2 demonstration cost model.
 *
 * Total estimated cost = (unit price × quantity) + delivery cost
 *                      + delay hours × production loss per hour
 *
 * "Delay hours" is the supplier's quoted delivery time: the line is assumed to
 * stay down until the part arrives. This is a simplification, documented in the
 * UI, not a supplier commitment.
 */
export function calculateOfferCost(offer: CostInput, quantity: number, lossPerHour: number): CostBreakdown {
  const unitCost = offer.unitPrice * quantity
  const delayHours = offer.deliveryHours
  const delayCost = delayHours * lossPerHour
  return {
    unitCost,
    deliveryCost: offer.deliveryCost,
    delayHours,
    delayCost,
    total: unitCost + offer.deliveryCost + delayCost,
  }
}

/**
 * Sorts offers by total downtime-adjusted cost. Callers decide which
 * compatibility groups belong in the ranking — variants are never
 * auto-substituted.
 */
export function rankByCost<T extends CostInput & { id: string }>(
  offers: T[],
  quantity: number,
  lossPerHour: number,
): RankedOffer<T>[] {
  return offers
    .map((offer) => ({ offer, cost: calculateOfferCost(offer, quantity, lossPerHour), rank: 0 }))
    .sort((a, b) => a.cost.total - b.cost.total)
    .map((entry, index) => ({ ...entry, rank: index + 1 }))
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

// ---------------------------------------------------------------------------
// Phase 3: client-side recalculation mirroring the backend economics engine.
// The slider adjusts the production loss locally; the formula and tie-break
// chain are identical to services/matching/economics.ts on the backend.
// ---------------------------------------------------------------------------

import type { EconomicBreakdown, RankedMatch } from '../../types/api'

export function computeMatchEconomics(
  match: { unitPrice: number; delivery: { estimatedMinutes: number; cost: number } | null },
  quantity: number,
  lossPerHour: number,
): EconomicBreakdown | null {
  if (!match.delivery) return null
  const round2 = (value: number) => Math.round(value * 100) / 100
  const procurementCost = round2(match.unitPrice * quantity)
  const downtimeHours = round2(match.delivery.estimatedMinutes / 60)
  const downtimeCost = round2(downtimeHours * lossPerHour)
  return {
    procurementCost,
    deliveryCost: round2(match.delivery.cost),
    downtimeHours,
    downtimeCost,
    totalEstimatedCost: round2(procurementCost + match.delivery.cost + downtimeCost),
  }
}

/**
 * Recomputes economics for every ranked match at a new hourly loss, re-applies
 * the deterministic tie-break chain and reassigns ranks, savings and
 * indicators. Alternatives never enter the ranking.
 */
export function recalculateRanked(
  ranked: RankedMatch[],
  quantity: number,
  lossPerHour: number,
): RankedMatch[] {
  const withEconomics = ranked.map((match) => ({
    match,
    economics: computeMatchEconomics(match, quantity, lossPerHour),
  }))

  const sorted = withEconomics
    .filter((entry): entry is { match: RankedMatch; economics: EconomicBreakdown } =>
      entry.economics !== null,
    )
    .sort((a, b) => {
      const byTotal = a.economics.totalEstimatedCost - b.economics.totalEstimatedCost
      if (Math.abs(byTotal) > 0.005) return byTotal
      const aMinutes = a.match.delivery?.estimatedMinutes ?? Number.POSITIVE_INFINITY
      const bMinutes = b.match.delivery?.estimatedMinutes ?? Number.POSITIVE_INFINITY
      if (aMinutes !== bMinutes) return aMinutes - bMinutes
      const aDistance = a.match.distanceKm ?? Number.POSITIVE_INFINITY
      const bDistance = b.match.distanceKm ?? Number.POSITIVE_INFINITY
      if (aDistance !== bDistance) return aDistance - bDistance
      if (a.match.supplier.verificationStatus !== b.match.supplier.verificationStatus) {
        return a.match.supplier.verificationStatus === 'verified' ? -1 : 1
      }
      const aVerified = a.match.lastVerifiedAt ? Date.parse(a.match.lastVerifiedAt) : 0
      const bVerified = b.match.lastVerifiedAt ? Date.parse(b.match.lastVerifiedAt) : 0
      if (aVerified !== bVerified) return bVerified - aVerified
      return a.match.inventoryId.localeCompare(b.match.inventoryId)
    })

  if (sorted.length === 0) return []

  const baselineTotal = Math.max(...sorted.map((entry) => entry.economics.totalEstimatedCost))
  const baselineDelay = Math.max(...sorted.map((entry) => entry.economics.downtimeHours))
  const fastestId = sorted.reduce((best, entry) =>
    (entry.match.delivery?.estimatedMinutes ?? Number.POSITIVE_INFINITY) <
    (best.match.delivery?.estimatedMinutes ?? Number.POSITIVE_INFINITY)
      ? entry
      : best,
  ).match.inventoryId
  const cheapestId = sorted.reduce((best, entry) =>
    entry.economics.procurementCost < best.economics.procurementCost ? entry : best,
  ).match.inventoryId

  return sorted.map((entry, index) => ({
    ...entry.match,
    economics: entry.economics,
    rank: index + 1,
    potentialSavings: Math.round((baselineTotal - entry.economics.totalEstimatedCost) * 100) / 100,
    potentialDowntimeReductionHours:
      Math.round((baselineDelay - entry.economics.downtimeHours) * 100) / 100,
    indicators: {
      fastest: entry.match.inventoryId === fastestId,
      lowestProcurementCost: entry.match.inventoryId === cheapestId,
      lowestTotalEconomicCost: index === 0,
    },
  }))
}
