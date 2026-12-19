import { getSupabase, mapSupabaseError } from '../supabase.js'
import { HttpError } from '../../utils/HttpError.js'
import { normalizePartNumber } from '../../schemas/part.js'
import { env } from '../../config/env.js'
import type {
  EmergencyRequestDto,
  OrganizationType,
  PartCategory,
  VerificationStatus,
} from '../../types/dto.js'
import { getRequest } from '../requests.service.js'
import { assessCompatibility, type CompatibilityAssessment } from './compatibility.js'
import { computeEconomics, haversineKm, rankEligible, type EconomicBreakdown } from './economics.js'

/**
 * Smart supplier discovery.
 *
 * Pure classification + economics over a candidate list, plus the DB-backed
 * retrieval path. Distance is straight-line (Haversine) and always labelled as
 * an approximation. Delivery estimates are either supplier-provided (offers) or
 * clearly-labelled planning assumptions — never fabricated live traffic data.
 */

export interface PlanningAssumptions {
  handlingMinutes: number
  averageSpeedKmh: number
  deliveryBaseCost: number
  deliveryCostPerKm: number
}

export function defaultPlanningAssumptions(): PlanningAssumptions {
  return {
    handlingMinutes: env.MATCH_HANDLING_MINUTES,
    averageSpeedKmh: env.MATCH_AVERAGE_SPEED_KMH,
    deliveryBaseCost: env.MATCH_DELIVERY_BASE_COST,
    deliveryCostPerKm: env.MATCH_DELIVERY_COST_PER_KM,
  }
}

export interface CandidateInput {
  inventoryId: string
  supplier: {
    id: string
    name: string
    organizationType: OrganizationType | string
    industrialArea: string
    verificationStatus: VerificationStatus | string
    latitude: number | null
    longitude: number | null
  }
  part: {
    id?: string
    partNumber: string
    normalizedPartNumber?: string
    manufacturer: string | null
    partName: string
    category: PartCategory
    specifications: Record<string, string | number | null>
    unitOfMeasure?: string
  }
  quantityFree: number
  unitPrice: number
  currency: string
  condition: string
  lastVerifiedAt: string | null
  /** Supplier-provided estimate from a recorded offer, when one exists. */
  supplierDeliveryMinutes: number | null
  supplierDeliveryCost: number | null
}

export interface MatchRequestInput {
  id: string
  requestedCategory: PartCategory | null
  requestedPartNumber: string | null
  requiredSpecifications: Record<string, string | number | null>
  quantity: number
  productionLossPerHour: number
  latitude: number | null
  longitude: number | null
  requesterOrganizationId: string
  requesterName: string
  status: string
}

export interface DeliveryEstimate {
  estimatedMinutes: number
  cost: number
  source: 'supplier_offer' | 'planning_assumption'
  label: string
}

export interface AssessedMatch {
  inventoryId: string
  supplier: CandidateInput['supplier']
  part: CandidateInput['part']
  compatibility: CompatibilityAssessment
  availableQuantity: number
  unitPrice: number
  currency: string
  condition: string
  distanceKm: number | null
  distanceApproximate: boolean
  lastVerifiedAt: string | null
  stockAgeDays: number | null
  delivery: DeliveryEstimate | null
  economics: EconomicBreakdown | null
  excludedFromRankingReason: string | null
}

export interface RankedMatch extends AssessedMatch {
  rank: number
  potentialSavings: number
  potentialDowntimeReductionHours: number
  indicators: {
    fastest: boolean
    lowestProcurementCost: boolean
    lowestTotalEconomicCost: boolean
  }
}

export interface MatchReport {
  request: MatchRequestInput
  lossPerHour: number
  ranked: RankedMatch[]
  alternatives: AssessedMatch[]
  insufficientStock: AssessedMatch[]
  noDeliveryEstimate: AssessedMatch[]
  incompatible: AssessedMatch[]
  insufficientInformation: AssessedMatch[]
  savingsBaselineTotal: number | null
  assumptions: string[]
}

function stockAgeDays(verifiedAt: string | null, now: Date): number | null {
  if (!verifiedAt) return null
  const age = (now.getTime() - Date.parse(verifiedAt)) / 86_400_000
  return Number.isFinite(age) ? Math.max(0, Math.round(age)) : null
}

function planDelivery(distanceKm: number, planning: PlanningAssumptions): DeliveryEstimate {
  const minutes = Math.round(planning.handlingMinutes + (distanceKm / planning.averageSpeedKmh) * 60)
  const cost = Math.round((planning.deliveryBaseCost + planning.deliveryCostPerKm * distanceKm) * 100) / 100
  return {
    estimatedMinutes: minutes,
    cost,
    source: 'planning_assumption',
    label: `Planning assumption: ${planning.handlingMinutes} min handling + ${planning.averageSpeedKmh} km/h over ${distanceKm} km straight-line distance. Not a supplier quote.`,
  }
}

export function buildMatchReport(
  request: MatchRequestInput,
  candidates: CandidateInput[],
  options: { lossPerHour: number; planning: PlanningAssumptions; now?: Date },
): MatchReport {
  const now = options.now ?? new Date()
  const lossPerHour = options.lossPerHour

  const eligible: AssessedMatch[] = []
  const alternatives: AssessedMatch[] = []
  const insufficientStock: AssessedMatch[] = []
  const noDeliveryEstimate: AssessedMatch[] = []
  const incompatible: AssessedMatch[] = []
  const insufficientInformation: AssessedMatch[] = []

  for (const candidate of candidates) {
    const assessment = assessCompatibility(
      {
        category: request.requestedCategory,
        partNumber: request.requestedPartNumber,
        specifications: request.requiredSpecifications ?? {},
      },
      {
        category: candidate.part.category,
        partNumber: candidate.part.partNumber,
        manufacturer: candidate.part.manufacturer ?? null,
        specifications: candidate.part.specifications ?? {},
      },
    )

    const distanceKm =
      request.latitude !== null &&
      request.longitude !== null &&
      candidate.supplier.latitude !== null &&
      candidate.supplier.longitude !== null
        ? haversineKm(
            { latitude: request.latitude, longitude: request.longitude },
            { latitude: candidate.supplier.latitude, longitude: candidate.supplier.longitude },
          )
        : null

    let delivery: DeliveryEstimate | null = null
    if (candidate.supplierDeliveryMinutes !== null) {
      delivery = {
        estimatedMinutes: candidate.supplierDeliveryMinutes,
        cost: candidate.supplierDeliveryCost ?? 0,
        source: 'supplier_offer',
        label: 'Supplier-provided estimate recorded on their offer.',
      }
    } else if (distanceKm !== null) {
      delivery = planDelivery(distanceKm, options.planning)
    }

    const match: AssessedMatch = {
      inventoryId: candidate.inventoryId,
      supplier: candidate.supplier,
      part: candidate.part,
      compatibility: assessment,
      availableQuantity: candidate.quantityFree,
      unitPrice: candidate.unitPrice,
      currency: candidate.currency,
      condition: candidate.condition,
      distanceKm,
      distanceApproximate: true,
      lastVerifiedAt: candidate.lastVerifiedAt,
      stockAgeDays: stockAgeDays(candidate.lastVerifiedAt, now),
      delivery,
      economics: null,
      excludedFromRankingReason: null,
    }

    if (assessment.classification === 'incompatible') {
      incompatible.push(match)
      continue
    }
    if (assessment.classification === 'insufficient_information') {
      insufficientInformation.push(match)
      continue
    }

    const hasStock = candidate.quantityFree >= request.quantity
    if (!hasStock) {
      match.excludedFromRankingReason = `INSUFFICIENT_STOCK: only ${candidate.quantityFree} of ${request.quantity} required units are free.`
      insufficientStock.push(match)
      continue
    }

    if (!delivery) {
      match.excludedFromRankingReason =
        'NO_DELIVERY_ESTIMATE: no supplier estimate and no coordinates for a planning assumption — excluded from economic ranking.'
      noDeliveryEstimate.push(match)
      continue
    }

    match.economics = computeEconomics({
      unitPrice: candidate.unitPrice,
      quantity: request.quantity,
      deliveryCost: delivery.cost,
      deliveryMinutes: delivery.estimatedMinutes,
      lossPerHour,
    })

    if (assessment.classification === 'exact') {
      eligible.push(match)
    } else {
      // potential_alternative: shown with costs for information, but never
      // ranked as a procurement recommendation.
      match.excludedFromRankingReason = 'REQUIRES_ENGINEERING_APPROVAL: potential alternative, not an exact match.'
      alternatives.push(match)
    }
  }

  const rankedFromEligible = rankEligible(
    eligible.map((match) => ({
      id: match.inventoryId,
      economics: match.economics as EconomicBreakdown,
      deliveryMinutes: match.delivery?.estimatedMinutes ?? null,
      distanceKm: match.distanceKm,
      supplierVerified: match.supplier.verificationStatus === 'verified',
      stockVerifiedAt: match.lastVerifiedAt,
      partNumberMatch: match.compatibility.partNumberMatch,
    })),
  )
  const byId = new Map(eligible.map((match) => [match.inventoryId, match]))

  const fastestId =
    rankedFromEligible.length > 0
      ? rankedFromEligible.reduce((best, entry) =>
          (entry.candidate.deliveryMinutes ?? Number.POSITIVE_INFINITY) <
          (best.candidate.deliveryMinutes ?? Number.POSITIVE_INFINITY)
            ? entry
            : best,
        ).candidate.id
      : null
  const lowestProcurementId =
    rankedFromEligible.length > 0
      ? rankedFromEligible.reduce((best, entry) =>
          entry.candidate.economics.procurementCost < best.candidate.economics.procurementCost
            ? entry
            : best,
        ).candidate.id
      : null

  const ranked: RankedMatch[] = rankedFromEligible.map((entry) => {
    const match = byId.get(entry.candidate.id) as AssessedMatch
    return {
      ...match,
      rank: entry.rank,
      potentialSavings: entry.potentialSavings ?? 0,
      potentialDowntimeReductionHours: entry.potentialDowntimeReductionHours ?? 0,
      indicators: {
        fastest: entry.candidate.id === fastestId,
        lowestProcurementCost: entry.candidate.id === lowestProcurementId,
        lowestTotalEconomicCost: entry.rank === 1,
      },
    }
  })

  return {
    request,
    lossPerHour,
    ranked,
    alternatives,
    insufficientStock,
    noDeliveryEstimate,
    incompatible,
    insufficientInformation,
    savingsBaselineTotal:
      ranked.length > 0 ? (ranked[ranked.length - 1]?.economics?.totalEstimatedCost ?? null) : null,
    assumptions: [
      'Distances are straight-line (Haversine) approximations from stored coordinates, not road distances.',
      `When a supplier has not provided a delivery estimate, a labelled planning assumption is used: ${options.planning.handlingMinutes} minutes handling + travel at ${options.planning.averageSpeedKmh} km/h, and delivery cost ${options.planning.deliveryBaseCost} + ${options.planning.deliveryCostPerKm}/km. These are not supplier quotes.`,
      'Estimated downtime cost assumes the line stays down until the part arrives (delivery estimate), at the production loss per hour entered for the request.',
      'Potential savings are differences between estimates — not realized savings.',
    ],
  }
}

// ---------------------------------------------------------------------------
// Database-backed retrieval
// ---------------------------------------------------------------------------

interface PartRowLite {
  id: string
  category: PartCategory
  manufacturer: string
  part_number: string
  normalized_part_number: string
  part_name: string
  specifications: Record<string, string | number | null>
  unit_of_measure: string
}

interface InventoryRowLite {
  id: string
  organization_id: string
  part_id: string
  quantity_available: number
  quantity_reserved: number
  unit_price: number
  currency: string
  condition: string
  stock_status: string
  last_verified_at: string | null
}

interface OrganizationRowLite {
  id: string
  name: string
  organization_type: OrganizationType
  industrial_area: string
  verification_status: VerificationStatus
  latitude: number | null
  longitude: number | null
}

interface OfferRowLite {
  inventory_id: string
  estimated_delivery_minutes: number
  delivery_cost: number
  status: string
}

function mapRequestDto(dto: EmergencyRequestDto): MatchRequestInput {
  return {
    id: dto.id,
    requestedCategory: dto.requestedCategory,
    requestedPartNumber: dto.requestedPartNumber,
    requiredSpecifications: dto.requiredSpecifications,
    quantity: dto.quantity,
    productionLossPerHour: dto.productionLossPerHour,
    latitude: dto.latitude,
    longitude: dto.longitude,
    requesterOrganizationId: dto.requesterOrganizationId,
    requesterName: dto.requesterName,
    status: dto.status,
  }
}

export async function getRequestMatches(
  id: string,
  lossPerHourOverride?: number,
): Promise<MatchReport> {
  const requestDto = await getRequest(id)
  const request = mapRequestDto(requestDto)
  const lossPerHour =
    lossPerHourOverride !== undefined && lossPerHourOverride >= 0
      ? lossPerHourOverride
      : request.productionLossPerHour

  const db = getSupabase()

  // Candidate parts: same category, plus any part whose normalized number
  // resembles the requested number (fuzzy retrieval only — the engine decides
  // compatibility, never the similarity score).
  let partsQuery = db.from('parts').select('*')
  if (request.requestedPartNumber) {
    const target = normalizePartNumber(request.requestedPartNumber)
    const token = target.split(/[-/.]/).filter((part) => part.length >= 3)[0] ?? target
    if (request.requestedCategory) {
      partsQuery = partsQuery.or(`category.eq.${request.requestedCategory},normalized_part_number.ilike.%${token}%`)
    } else {
      partsQuery = partsQuery.ilike('normalized_part_number', `%${token}%`)
    }
  } else if (request.requestedCategory) {
    partsQuery = partsQuery.eq('category', request.requestedCategory)
  } else {
    throw new HttpError(
      422,
      'VALIDATION_ERROR',
      'This request has neither a part number nor a category — matching needs at least one of them.',
    )
  }
  partsQuery = partsQuery.limit(120)

  const { data: partData, error: partError } = await partsQuery
  if (partError) throw mapSupabaseError(partError)
  const parts = (partData ?? []) as PartRowLite[]
  const partIds = parts.map((part) => part.id)
  const partById = new Map(parts.map((part) => [part.id, part]))

  const candidates: CandidateInput[] = []
  if (partIds.length > 0) {
    const { data: inventoryData, error: inventoryError } = await db
      .from('inventory')
      .select('*')
      .in('part_id', partIds)
      .neq('stock_status', 'archived')
      .neq('organization_id', request.requesterOrganizationId)
      .gt('quantity_reserved', -1)
      .limit(240)
    if (inventoryError) throw mapSupabaseError(inventoryError)

    const inventoryRows = ((inventoryData ?? []) as InventoryRowLite[]).filter(
      (row) => row.quantity_available - row.quantity_reserved > 0,
    )

    if (inventoryRows.length > 0) {
      const supplierIds = [...new Set(inventoryRows.map((row) => row.organization_id))]
      const { data: orgData, error: orgError } = await db
        .from('organizations')
        .select('*')
        .in('id', supplierIds)
      if (orgError) throw mapSupabaseError(orgError)
      const orgById = new Map(
        ((orgData ?? []) as OrganizationRowLite[]).map((org) => [org.id, org]),
      )

      // Supplier-provided delivery estimates recorded as offers.
      const { data: offerData, error: offerError } = await db
        .from('supplier_offers')
        .select('inventory_id, estimated_delivery_minutes, delivery_cost, status')
        .eq('request_id', id)
        .in('status', ['pending', 'accepted'])
      if (offerError) throw mapSupabaseError(offerError)
      const offerByInventory = new Map(
        ((offerData ?? []) as OfferRowLite[]).map((offer) => [offer.inventory_id, offer]),
      )

      for (const row of inventoryRows) {
        const part = partById.get(row.part_id)
        const supplier = orgById.get(row.organization_id)
        if (!part || !supplier) continue
        const offer = offerByInventory.get(row.id)
        candidates.push({
          inventoryId: row.id,
          supplier: {
            id: supplier.id,
            name: supplier.name,
            organizationType: supplier.organization_type,
            industrialArea: supplier.industrial_area,
            verificationStatus: supplier.verification_status,
            latitude: supplier.latitude,
            longitude: supplier.longitude,
          },
          part: {
            id: part.id,
            partNumber: part.part_number,
            normalizedPartNumber: part.normalized_part_number,
            manufacturer: part.manufacturer,
            partName: part.part_name,
            category: part.category,
            specifications: part.specifications ?? {},
            unitOfMeasure: part.unit_of_measure,
          },
          quantityFree: row.quantity_available - row.quantity_reserved,
          unitPrice: row.unit_price,
          currency: row.currency,
          condition: row.condition,
          lastVerifiedAt: row.last_verified_at,
          supplierDeliveryMinutes: offer?.estimated_delivery_minutes ?? null,
          supplierDeliveryCost: offer?.delivery_cost ?? null,
        })
      }
    }
  }

  return buildMatchReport(request, candidates, {
    lossPerHour,
    planning: defaultPlanningAssumptions(),
  })
}
