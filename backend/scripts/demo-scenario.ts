/**
 * PartPing — Phase 3&4 demonstration scenario.
 *
 * "A factory urgently needs two sealed 6205 bearings."
 *
 * Runs the complete intelligence pipeline against the synthetic Nagpur seed
 * dataset (mirrored fixtures — the same rows database/seed/seed.sql inserts):
 *
 *   1. Natural-language extraction (live Gemini when GEMINI_API_KEY is set,
 *      otherwise a clearly labelled recorded fixture — never a fabricated
 *      "successful" AI call).
 *   2. Engineer review of the extracted specification.
 *   3. Emergency request construction.
 *   4. Candidate retrieval + deterministic compatibility classification.
 *   5. Downtime-aware economic ranking with labelled assumptions.
 *   6. Re-ranking at a different production loss per hour.
 *
 * The compatibility and economics engines are the REAL production code —
 * only the data source is in-memory because this sandbox has no database
 * credentials.
 */
import { extractRequest } from '../src/services/ai/extraction.js'
import { isAiExtractionConfigured, env } from '../src/config/env.js'

const SCENARIO_DESCRIPTION =
  'Urgently need 2 SKF 6205-2RS bearings with 25 mm bore for a stopped conveyor. Factory is in Hingna MIDC. Production loss is approximately Rs. 30,000 per hour. Required within 2 hours.'

function line(char = '─', width = 74): string {
  return char.repeat(width)
}

function money(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`
}

function fmtHours(value: number): string {
  return `${value.toFixed(2)} h`
}

// ---------------------------------------------------------------------------
// Step 1 — extraction
// ---------------------------------------------------------------------------

const RECORDED_EXTRACTION = {
  source: 'gemini' as const,
  model: `${env.GEMINI_MODEL} (recorded fixture — no live call)`,
  extractedAt: new Date().toISOString(),
  extraction: {
    category: 'bearing' as const,
    partName: 'Deep groove ball bearing',
    manufacturer: 'SKF',
    partNumber: '6205-2RS',
    normalizedPartNumber: '6205-2RS',
    quantity: 2,
    urgency: 'critical' as const,
    productionLossPerHour: 30000,
    requiredDeliveryHours: 2,
    factoryLocation: 'Hingna MIDC',
    specifications: {
      bore_mm: 25,
      seal_type: '2RS',
      od_mm: null,
      width_mm: null,
      clearance: null,
    } as Record<string, string | number | null>,
    missingFields: ['od_mm', 'width_mm', 'clearance'],
    ambiguousFields: [],
    evidence: [
      { field: 'partNumber', quote: 'SKF 6205-2RS bearings', source: 'description' as const },
      { field: 'quantity', quote: 'need 2 SKF', source: 'description' as const },
      { field: 'bore_mm', quote: '25 mm bore', source: 'description' as const },
      { field: 'productionLossPerHour', quote: 'Rs. 30,000 per hour', source: 'description' as const },
    ],
  },
  notes: [],
}

async function runExtraction() {
  if (isAiExtractionConfigured()) {
    console.log('  GEMINI_API_KEY detected — calling the live Gemini model.\n')
    return extractRequest({ description: SCENARIO_DESCRIPTION })
  }
  console.log('  GEMINI_API_KEY not set — using the RECORDED extraction fixture.')
  console.log('  (No AI provider is called; nothing is claimed as a live result.)\n')
  return RECORDED_EXTRACTION
}

// ---------------------------------------------------------------------------
// Fixtures mirroring database/seed/seed.sql
// ---------------------------------------------------------------------------

const REQUEST = {
  id: 'demo-request-0001',
  requestedCategory: 'bearing' as const,
  requestedPartNumber: '6205-2RS',
  requiredSpecifications: {
    bore_mm: 25,
    od_mm: 52,
    width_mm: 15,
    seal_type: '2RS',
  },
  quantity: 2,
  productionLossPerHour: 30000,
  latitude: 21.138,
  longitude: 79.048,
  requesterOrganizationId: 'aaaaaaaa-0000-4000-8000-000000000001',
  requesterName: 'Nagpur Metalworks Pvt Ltd (synthetic)',
  status: 'open',
}

const HINGNA = {
  id: 'aaaaaaaa-0000-4000-8000-000000000005',
  name: 'Hingna Bearing House',
  organizationType: 'dealer',
  industrialArea: 'Hingna MIDC',
  verificationStatus: 'verified',
  latitude: 21.135,
  longitude: 79.052,
}
const BUTIBORI = {
  id: 'aaaaaaaa-0000-4000-8000-000000000006',
  name: 'Butibori Industrial Supplies',
  organizationType: 'dealer',
  industrialArea: 'Butibori MIDC',
  verificationStatus: 'verified',
  latitude: 21.048,
  longitude: 79.029,
}

const CANDIDATES = [
  {
    inventoryId: 'seed-inv-0003 · Hingna × SKF 6205-2RS (CN)',
    supplier: HINGNA,
    part: {
      partNumber: '6205-2RS',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, rubber seal',
      category: 'bearing' as const,
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'CN' },
    },
    quantityFree: 6,
    unitPrice: 2350,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-11-19T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
  },
  {
    inventoryId: 'seed-inv-0016 · Butibori × NSK 6205-2RS',
    supplier: BUTIBORI,
    part: {
      partNumber: '6205-2RS',
      manufacturer: 'NSK',
      partName: 'Deep groove ball bearing, rubber seal',
      category: 'bearing' as const,
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'CN' },
    },
    quantityFree: 12,
    unitPrice: 1890,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-11-29T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
  },
  {
    inventoryId: 'seed-inv-0001 · Hingna × SKF 6205-2RS/C3',
    supplier: HINGNA,
    part: {
      partNumber: '6205-2RS/C3',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, rubber seal, C3 clearance',
      category: 'bearing' as const,
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'C3' },
    },
    quantityFree: 14,
    unitPrice: 2450,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-12-10T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
  },
  {
    inventoryId: 'seed-inv-0002 · Hingna × SKF 6205-ZZ',
    supplier: HINGNA,
    part: {
      partNumber: '6205-ZZ',
      manufacturer: 'SKF',
      partName: 'Deep groove ball bearing, metal shields',
      category: 'bearing' as const,
      specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: 'ZZ', clearance: 'CN' },
    },
    quantityFree: 22,
    unitPrice: 2180,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-12-10T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
  },
  {
    inventoryId: 'seed-inv-0005 · Hingna × FAG 6305-2RS',
    supplier: HINGNA,
    part: {
      partNumber: '6305-2RS',
      manufacturer: 'FAG',
      partName: 'Deep groove ball bearing, rubber seal — larger OD',
      category: 'bearing' as const,
      specifications: { bore_mm: 25, od_mm: 62, width_mm: 17, seal_type: '2RS', clearance: 'CN' },
    },
    quantityFree: 2,
    unitPrice: 3120,
    currency: 'INR',
    condition: 'new',
    lastVerifiedAt: '2026-12-10T00:00:00Z',
    supplierDeliveryMinutes: null,
    supplierDeliveryCost: null,
  },
]

// ---------------------------------------------------------------------------
// Run the scenario
// ---------------------------------------------------------------------------

const { buildMatchReport, defaultPlanningAssumptions } = await import(
  '../src/services/matching/matching.service.js'
)

console.log(line('━'))
console.log('PARTPING — END-TO-END DEMONSTRATION (synthetic Nagpur dataset)')
console.log(line('━'))

console.log('\nSTEP 1 · Natural-language extraction')
console.log(line())
console.log(`  "${SCENARIO_DESCRIPTION}"`)
const extraction = await runExtraction()
console.log(`  Extracted by: ${extraction.model}`)
console.log('  Fields:')
for (const [key, value] of Object.entries({
  category: extraction.extraction.category,
  manufacturer: extraction.extraction.manufacturer,
  partNumber: extraction.extraction.partNumber,
  quantity: extraction.extraction.quantity,
  urgency: extraction.extraction.urgency,
  productionLossPerHour: extraction.extraction.productionLossPerHour,
  requiredDeliveryHours: extraction.extraction.requiredDeliveryHours,
})) {
  console.log(`    ${key.padEnd(22)} ${value === null ? 'null (not stated)' : value}`)
}
console.log('  Specifications:')
for (const [key, value] of Object.entries(extraction.extraction.specifications)) {
  console.log(`    ${key.padEnd(22)} ${value === null ? 'null (not stated)' : value}`)
}
console.log(`  Missing fields: ${extraction.extraction.missingFields.join(', ')}`)
console.log(`  Evidence: ${extraction.extraction.evidence.length} quoted fragments`)

console.log('\nSTEP 2 · Engineer review (nothing is saved until confirmed)')
console.log(line())
console.log('  The engineer confirms the seal requirement and adds the known geometry:')
console.log('    bore_mm=25 · od_mm=52 · width_mm=15 · seal_type=2RS (sealed)')

console.log('\nSTEP 3 · Emergency request (POST /api/requests payload)')
console.log(line())
console.log(`  Requester:    ${REQUEST.requesterName}`)
console.log(`  Part:         ${REQUEST.requestedPartNumber} × ${REQUEST.quantity}`)
console.log(`  Loss per hr:  ${money(REQUEST.productionLossPerHour)}`)
console.log('  NOTE: this sandbox has no database credentials, so the request is held')
console.log('  in memory for the demonstration. With SUPABASE_* configured, this row')
console.log('  is persisted and GET /api/requests/:id/matches produces this exact report.')

console.log('\nSTEP 4 · Compatibility classification (deterministic engine)')
console.log(line())
const planning = defaultPlanningAssumptions()
const report = buildMatchReport(REQUEST, CANDIDATES, {
  lossPerHour: REQUEST.productionLossPerHour,
  planning,
})
for (const match of [
  ...report.ranked,
  ...report.insufficientStock,
  ...report.noDeliveryEstimate,
  ...report.alternatives,
  ...report.incompatible,
  ...report.insufficientInformation,
]) {
  console.log(
    `  [${match.compatibility.classification.toUpperCase().padEnd(22)}] ${match.inventoryId}`,
  )
  console.log(`      ${match.compatibility.explanation}`)
  if (match.compatibility.reasonCodes.length > 0) {
    console.log(`      reasons: ${match.compatibility.reasonCodes.join(', ')}`)
  }
}

console.log('\nSTEP 5 · Downtime-aware economic ranking (production loss ₹30,000/hr)')
console.log(line())
console.log(`  Planning assumption for unquoted suppliers: ${planning.handlingMinutes} min handling`)
console.log(`  + travel at ${planning.averageSpeedKmh} km/h over straight-line distance (labelled, not a quote).`)
console.log()
for (const match of report.ranked) {
  const eco = match.economics
  if (!eco) continue
  console.log(`  #${match.rank} ${match.supplier.name} — ${match.part.manufacturer} ${match.part.partNumber}`)
  console.log(`     ${match.inventoryId}`)
  console.log(`     distance ${match.distanceKm} km (approx.) · delivery ${match.delivery?.estimatedMinutes} min (${match.delivery?.source === 'supplier_offer' ? 'supplier quote' : 'planning assumption'})`)
  console.log(`     parts ${money(eco.procurementCost)} + delivery ${money(eco.deliveryCost)} + downtime ${fmtHours(eco.downtimeHours)} × ${money(REQUEST.productionLossPerHour)}/hr = ${money(eco.downtimeCost)}`)
  console.log(`     TOTAL ESTIMATED COST ${money(eco.totalEstimatedCost)}${match.indicators.fastest ? ' · FASTEST' : ''}${match.indicators.lowestProcurementCost ? ' · LOWEST PROCUREMENT COST' : ''}${match.indicators.lowestTotalEconomicCost ? ' · LOWEST TOTAL' : ''}`)
  if (match.potentialSavings > 0) {
    console.log(`     potential saving vs costliest eligible option: ${money(match.potentialSavings)} (estimate — not realized)`)
  }
}

const winner = report.ranked[0]
const runnerUp = report.ranked[1]
if (winner && runnerUp && winner.unitPrice > runnerUp.unitPrice) {
  console.log()
  console.log('  WHY THE MORE EXPENSIVE PART CAN STILL WIN:')
  console.log(`  ${runnerUp.supplier.name} sells the bearing for ${money(runnerUp.unitPrice)} — cheaper per`)
  console.log(`  unit. But ${winner.supplier.name} is ${winner.distanceKm} km away vs ${runnerUp.distanceKm} km,`)
  console.log(`  saving ${fmtHours((runnerUp.economics?.downtimeHours ?? 0) - (winner.economics?.downtimeHours ?? 0))} of`)
  console.log(`  downtime = ${money((runnerUp.economics?.totalEstimatedCost ?? 0) - (winner.economics?.totalEstimatedCost ?? 0))} of avoided production loss.`)
}

console.log('\nSTEP 6 · Re-ranking when the production loss changes (slider)')
console.log(line())
for (const loss of [30_000, 10_000, 0]) {
  const reranked = buildMatchReport(REQUEST, CANDIDATES, { lossPerHour: loss, planning })
  const top = reranked.ranked[0]
  console.log(
    `  loss ${money(loss).padEnd(11)} → winner: ${(top?.supplier.name ?? '—').padEnd(30)} total ${money(top?.economics?.totalEstimatedCost ?? 0)}`,
  )
}
console.log()
console.log('  At ₹0/hr the ranking flips to the cheapest parts; at ₹30,000/hr the')
console.log('  nearby supplier wins because downtime dominates. The slider on the Smart')
console.log('  Matches page recalculates exactly this way.')

console.log('\nLABELS & HONESTY NOTES')
console.log(line())
console.log('  - All suppliers, stock rows and prices are SYNTHETIC seed data for Nagpur.')
console.log('  - Distances are straight-line (Haversine) approximations.')
console.log('  - Delivery times/costs for unquoted suppliers are LABELLED planning')
console.log('    assumptions, not supplier quotes and not live traffic.')
console.log('  - Potential savings are differences between estimates, not realized.')
console.log('  - Alternatives (6205-2RS/C3) are listed separately and never ranked.')
console.log('  - No live AI call was made unless the header above says otherwise.')
console.log(line('━'))
