import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const { computeEconomics, rankEligible, haversineKm } = await import(
  '../src/services/matching/economics.js'
)

test('total estimated economic cost matches the documented formula', () => {
  // Supplier A from the specification: price 1500, delivery 200, 24 hours,
  // production loss 25,000/hour, quantity 1 → 601,700.
  const a = computeEconomics({
    unitPrice: 1500,
    quantity: 1,
    deliveryCost: 200,
    deliveryMinutes: 24 * 60,
    lossPerHour: 25_000,
  })
  assert.equal(a.procurementCost, 1500)
  assert.equal(a.deliveryCost, 200)
  assert.equal(a.downtimeHours, 24)
  assert.equal(a.downtimeCost, 600_000)
  assert.equal(a.totalEstimatedCost, 601_700)

  // Supplier B: price 5000, delivery 500, 1 hour → 30,500.
  const b = computeEconomics({
    unitPrice: 5000,
    quantity: 1,
    deliveryCost: 500,
    deliveryMinutes: 60,
    lossPerHour: 25_000,
  })
  assert.equal(b.totalEstimatedCost, 30_500)
})

test('ranked potential savings against the baseline are 571,200 for supplier B', () => {
  const ranked = rankEligible([
    {
      id: 'A',
      economics: computeEconomics({ unitPrice: 1500, quantity: 1, deliveryCost: 200, deliveryMinutes: 1440, lossPerHour: 25_000 }),
      deliveryMinutes: 1440,
      distanceKm: 10,
      supplierVerified: true,
      stockVerifiedAt: '2026-12-01T00:00:00Z',
      partNumberMatch: true,
    },
    {
      id: 'B',
      economics: computeEconomics({ unitPrice: 5000, quantity: 1, deliveryCost: 500, deliveryMinutes: 60, lossPerHour: 25_000 }),
      deliveryMinutes: 60,
      distanceKm: 1,
      supplierVerified: true,
      stockVerifiedAt: '2026-12-01T00:00:00Z',
      partNumberMatch: true,
    },
  ])
  assert.equal(ranked[0]?.candidate.id, 'B')
  assert.equal(ranked[0]?.rank, 1)
  assert.equal(ranked[0]?.potentialSavings, 571_200)
  assert.equal(ranked[0]?.potentialDowntimeReductionHours, 23)
  assert.equal(ranked[1]?.potentialSavings, 0)
})

test('ranking flips when the hourly production loss changes', () => {
  const build = (lossPerHour: number) =>
    rankEligible([
      {
        id: 'far-cheap',
        economics: computeEconomics({ unitPrice: 1500, quantity: 2, deliveryCost: 400, deliveryMinutes: 600, lossPerHour }),
        deliveryMinutes: 600,
        distanceKm: 12,
        supplierVerified: true,
        stockVerifiedAt: null,
        partNumberMatch: true,
      },
      {
        id: 'near-costly',
        economics: computeEconomics({ unitPrice: 2350, quantity: 2, deliveryCost: 160, deliveryMinutes: 50, lossPerHour }),
        deliveryMinutes: 50,
        distanceKm: 0.6,
        supplierVerified: true,
        stockVerifiedAt: null,
        partNumberMatch: true,
      },
    ])

  const atHighLoss = build(25_000)
  assert.equal(atHighLoss[0]?.candidate.id, 'near-costly')

  const atZeroLoss = build(0)
  assert.equal(atZeroLoss[0]?.candidate.id, 'far-cheap')
})

test('equal totals break ties by delivery time, then distance, then verification', () => {
  const economics = computeEconomics({ unitPrice: 100, quantity: 1, deliveryCost: 10, deliveryMinutes: 30, lossPerHour: 0 })
  const ranked = rankEligible([
    { id: 'slow-near-verified', economics, deliveryMinutes: 90, distanceKm: 1, supplierVerified: true, stockVerifiedAt: '2026-12-01T00:00:00Z', partNumberMatch: true },
    { id: 'fast', economics, deliveryMinutes: 30, distanceKm: 9, supplierVerified: false, stockVerifiedAt: null, partNumberMatch: true },
    { id: 'slow-near-unverified', economics, deliveryMinutes: 90, distanceKm: 1, supplierVerified: false, stockVerifiedAt: null, partNumberMatch: true },
  ])
  assert.equal(ranked[0]?.candidate.id, 'fast')
  assert.equal(ranked[1]?.candidate.id, 'slow-near-verified')
  assert.equal(ranked[2]?.candidate.id, 'slow-near-unverified')
})

test('fresher stock wins before part-number preference in the final tie-break', () => {
  const economics = computeEconomics({ unitPrice: 100, quantity: 1, deliveryCost: 10, deliveryMinutes: 30, lossPerHour: 0 })
  const ranked = rankEligible([
    { id: 'stale', economics, deliveryMinutes: 30, distanceKm: 1, supplierVerified: true, stockVerifiedAt: '2026-10-01T00:00:00Z', partNumberMatch: true },
    { id: 'fresh', economics, deliveryMinutes: 30, distanceKm: 1, supplierVerified: true, stockVerifiedAt: '2026-12-15T00:00:00Z', partNumberMatch: false },
  ])
  assert.equal(ranked[0]?.candidate.id, 'fresh')
})

test('haversine distance is computed between Hingna and Butibori coordinates', () => {
  const km = haversineKm(
    { latitude: 21.138, longitude: 79.048 },
    { latitude: 21.048, longitude: 79.029 },
  )
  assert.ok(km > 10 && km < 11.5, `expected ~10.5 km, got ${km}`)
})
