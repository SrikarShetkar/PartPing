import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const { buildMatchReport, defaultPlanningAssumptions } = await import(
  '../src/services/matching/matching.service.js'
)

import type { CandidateInput, MatchRequestInput } from '../src/services/matching/matching.service.js'

// ---------------------------------------------------------------------------
// Fixtures mirror database/seed/seed.sql (Nagpur synthetic dataset):
// Nagpur Metalworks (requester, Hingna MIDC) needs two sealed 6205 bearings.
// ---------------------------------------------------------------------------

const REQUEST: MatchRequestInput = {
  id: 'dddddddd-0000-4000-8000-000000000010',
  requestedCategory: 'bearing',
  requestedPartNumber: '6205-2RS',
  requiredSpecifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS' },
  quantity: 2,
  productionLossPerHour: 30_000,
  latitude: 21.138,
  longitude: 79.048,
  requesterOrganizationId: 'aaaaaaaa-0000-4000-8000-000000000001',
  requesterName: 'Nagpur Metalworks Pvt Ltd',
  status: 'open',
}

function candidate(overrides: Partial<CandidateInput> = {}): CandidateInput {
  return {
    inventoryId: 'inv',
    supplier: {
      id: 'aaaaaaaa-0000-4000-8000-000000000005',
      name: 'Hingna Bearing House',
      organizationType: 'dealer',
      industrialArea: 'Hingna MIDC',
      verificationStatus: 'verified',
      latitude: 21.135,
      longitude: 79.052,
    },
    part: {
      partNumber: '6205-2RS',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, rubber seal',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'CN' },
    },
    quantityFree: 6,
    unitPrice: 2350,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-12-01T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
    ...overrides,
  }
}

const CANDIDATES: CandidateInput[] = [
  // Exact: SKF 6205-2RS at Hingna Bearing House (0.5 km away).
  candidate({ inventoryId: 'inv-hingna-skf-6205-2rs', unitPrice: 2350, quantityFree: 6 }),
  // Exact: NSK 6205-2RS at Butibori Industrial Supplies (~10.6 km away), cheaper.
  candidate({
    inventoryId: 'inv-butibori-nsk-6205-2rs',
    unitPrice: 1890,
    quantityFree: 12,
    lastVerifiedAt: '2026-11-25T00:00:00Z',
    supplier: {
      id: 'aaaaaaaa-0000-4000-8000-000000000006',
      name: 'Butibori Industrial Supplies',
      organizationType: 'dealer',
      industrialArea: 'Butibori MIDC',
      verificationStatus: 'verified',
      latitude: 21.048,
      longitude: 79.029,
    },
    part: {
      partNumber: '6205-2RS',
      manufacturer: 'NSK',
      partName: 'Deep groove ball bearing, rubber seal',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'CN' },
    },
  }),
  // Alternative: same geometry but the C3 designation differs from the request.
  candidate({
    inventoryId: 'inv-hingna-skf-6205-2rs-c3',
    unitPrice: 2450,
    quantityFree: 14,
    part: {
      partNumber: '6205-2RS/C3',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, rubber seal, C3 clearance',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'C3' },
    },
  }),
  // Incompatible: metal shields against an explicitly required rubber seal.
  candidate({
    inventoryId: 'inv-hingna-6205-zz',
    unitPrice: 2180,
    quantityFree: 22,
    part: {
      partNumber: '6205-ZZ',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, metal shields',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: 'ZZ', clearance: 'CN' },
    },
  }),
  // Incompatible: 6305-2RS is 62 mm OD.
  candidate({
    inventoryId: 'inv-hingna-6305-2rs',
    unitPrice: 3120,
    quantityFree: 2,
    part: {
      partNumber: '6305-2RS',
      manufacturer: 'FAG',
      partName: 'Deep groove ball bearing, rubber seal',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 62, width_mm: 17, seal_type: '2RS', clearance: 'CN' },
    },
  }),
  // Insufficient information: closure type never recorded on the paper register.
  candidate({
    inventoryId: 'inv-unknown-6205',
    unitPrice: 2000,
    quantityFree: 3,
    part: {
      partNumber: '6205',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, unrecorded variant',
      category: 'bearing',
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15 },
    },
  }),
]

const OPTIONS = {
  lossPerHour: 30_000,
  planning: defaultPlanningAssumptions(),
  now: new Date('2026-12-19T04:00:00Z'),
}

test('candidates are split into exact, alternative, incompatible and insufficient groups', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  assert.equal(report.ranked.length, 2)
  assert.equal(report.alternatives.length, 1)
  assert.equal(report.incompatible.length, 2)
  assert.equal(report.insufficientInformation.length, 1)
})

test('exact matches keep their catalogue identity in the report', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  const ids = report.ranked.map((match) => match.inventoryId)
  assert.ok(ids.includes('inv-hingna-skf-6205-2rs'))
  assert.ok(ids.includes('inv-butibori-nsk-6205-2rs'))
  const zz = report.incompatible.find((match) => match.inventoryId === 'inv-hingna-6205-zz')
  assert.ok(zz?.compatibility.reasonCodes.includes('SEAL_TYPE_MISMATCH'))
  const big = report.incompatible.find((match) => match.inventoryId === 'inv-hingna-6305-2rs')
  assert.ok(big?.compatibility.reasonCodes.includes('OD_MM_MISMATCH'))
})

test('delivery estimates for unquoted suppliers are labelled planning assumptions', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  const match = report.ranked.find((entry) => entry.inventoryId === 'inv-butibori-nsk-6205-2rs')
  assert.equal(match?.delivery?.source, 'planning_assumption')
  assert.match(match?.delivery?.label ?? '', /Not a supplier quote/)
  const expectedMinutes = Math.round(45 + (10.6 / 25) * 60)
  assert.ok(Math.abs((match?.delivery?.estimatedMinutes ?? 0) - expectedMinutes) <= 4)
})

test('a supplier-provided estimate is preferred over the planning assumption', () => {
  const withOffer = CANDIDATES.map((entry) =>
    entry.inventoryId === 'inv-hingna-skf-6205-2rs'
      ? { ...entry, supplierDeliveryMinutes: 30, supplierDeliveryCost: 100 }
      : entry,
  )
  const report = buildMatchReport(REQUEST, withOffer, OPTIONS)
  const match = report.ranked.find((entry) => entry.inventoryId === 'inv-hingna-skf-6205-2rs')
  assert.equal(match?.delivery?.source, 'supplier_offer')
  assert.equal(match?.delivery?.estimatedMinutes, 30)
})

test('the nearby supplier outranks the cheaper distant one at a high hourly loss', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  assert.equal(report.ranked[0]?.inventoryId, 'inv-hingna-skf-6205-2rs')
  const winner = report.ranked[0]
  const loser = report.ranked[1]
  assert.ok(loser && winner)
  assert.ok(winner.unitPrice > loser.unitPrice)
  assert.ok((winner.economics?.totalEstimatedCost ?? 0) < (loser.economics?.totalEstimatedCost ?? 0))
  // The downtime-aware explanation must be visible in the numbers.
  assert.ok((winner.economics?.downtimeCost ?? 0) < (loser.economics?.downtimeCost ?? 0))
})

test('ranking flips to the cheapest procurement when the hourly loss drops to zero', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, { ...OPTIONS, lossPerHour: 0 })
  assert.equal(report.ranked[0]?.inventoryId, 'inv-butibori-nsk-6205-2rs')
  assert.equal(report.ranked[1]?.inventoryId, 'inv-hingna-skf-6205-2rs')
})

test('indicators mark the fastest and the cheapest procurement options', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  const fastest = report.ranked.find((entry) => entry.indicators.fastest)
  const cheapest = report.ranked.find((entry) => entry.indicators.lowestProcurementCost)
  const lowestTotal = report.ranked.find((entry) => entry.indicators.lowestTotalEconomicCost)
  assert.equal(fastest?.inventoryId, 'inv-hingna-skf-6205-2rs')
  assert.equal(cheapest?.inventoryId, 'inv-butibori-nsk-6205-2rs')
  assert.equal(lowestTotal?.inventoryId, 'inv-hingna-skf-6205-2rs')
})

test('alternatives are visible with costs but never ranked as recommendations', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  const alternative = report.alternatives[0]
  assert.ok(alternative)
  assert.equal(alternative.compatibility.classification, 'potential_alternative')
  assert.ok(alternative.economics)
  assert.equal(alternative.excludedFromRankingReason !== null, true)
  assert.match(alternative.excludedFromRankingReason ?? '', /REQUIRES_ENGINEERING_APPROVAL/)
})

test('insufficient free stock is visible but excluded from ranking', () => {
  const withLowStock = CANDIDATES.concat([
    candidate({
      inventoryId: 'inv-low-stock-exact',
      quantityFree: 1,
      part: {
        partNumber: '6205-2RS',
        manufacturer: 'SKF',
        partName: 'Deep groove ball bearing, rubber seal',
        category: 'bearing',
        specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS' },
      },
    }),
  ])
  const report = buildMatchReport(REQUEST, withLowStock, OPTIONS)
  const lowStock = report.insufficientStock.find((entry) => entry.inventoryId === 'inv-low-stock-exact')
  assert.ok(lowStock)
  assert.match(lowStock.excludedFromRankingReason ?? '', /INSUFFICIENT_STOCK/)
  assert.equal(report.ranked.length, 2)
})

test('suppliers without coordinates and without estimates are excluded from ranking', () => {
  const noCoords = candidate({
    inventoryId: 'inv-no-coords',
    supplier: {
      id: 'aaaaaaaa-0000-4000-8000-000000000099',
      name: 'Distant Dealer Without Coordinates',
      organizationType: 'dealer',
      industrialArea: 'Unknown',
      verificationStatus: 'unverified',
      latitude: null,
      longitude: null,
    },
  })
  const report = buildMatchReport(REQUEST, CANDIDATES.concat([noCoords]), OPTIONS)
  const excluded = report.noDeliveryEstimate.find((entry) => entry.inventoryId === 'inv-no-coords')
  assert.ok(excluded)
  assert.equal(excluded?.distanceKm, null)
  assert.match(excluded?.excludedFromRankingReason ?? '', /NO_DELIVERY_ESTIMATE/)
})

test('distances are labelled as straight-line approximations', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  assert.ok(report.assumptions.some((note) => note.includes('straight-line')))
  const match = report.ranked[0]
  assert.equal(match?.distanceApproximate, true)
  assert.ok((match?.distanceKm ?? 0) < 1)
})

test('potential savings are reported as estimates against the worst baseline', () => {
  const report = buildMatchReport(REQUEST, CANDIDATES, OPTIONS)
  const baseline = report.savingsBaselineTotal
  assert.ok(baseline !== null)
  const best = report.ranked[0]
  const worst = report.ranked[1]
  assert.ok(best && worst)
  // The best option carries the largest saving vs. the most expensive
  // eligible supplier; the baseline itself reports zero.
  assert.ok((best.potentialSavings ?? 0) > 0)
  assert.equal(worst.potentialSavings, 0)
  const reconstructed =
    (best.economics?.totalEstimatedCost ?? 0) + (best.potentialSavings ?? 0)
  assert.ok(Math.abs(reconstructed - (baseline ?? 0)) <= 1)
})
