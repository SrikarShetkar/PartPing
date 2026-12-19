import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.LOG_LEVEL = 'silent'

const { assessCompatibility } = await import('../src/services/matching/compatibility.js')
const { parseBearingNumber, parseBeltNumber } = await import('../src/services/matching/partNumbers.js')

import type { MatchRequirement, MatchCandidate } from '../src/services/matching/compatibility.js'

function requirement(
  overrides: Partial<MatchRequirement> = {},
): MatchRequirement {
  return {
    category: 'bearing',
    partNumber: '6205-2RS',
    specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS' },
    ...overrides,
  }
}

function candidate(overrides: Partial<MatchCandidate> = {}): MatchCandidate {
  return {
    category: 'bearing',
    partNumber: '6205-2RS',
    manufacturer: 'SKF',
    specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'CN' },
    ...overrides,
  }
}

test('6205-2RS with matching specifications is an exact catalogue match', () => {
  const result = assessCompatibility(requirement(), candidate())
  assert.equal(result.classification, 'exact')
  assert.equal(result.partNumberMatch, true)
  assert.ok(result.reasonCodes.length === 0 || result.reasonCodes.includes('PART_NUMBER_DIFFERS') === false)
  assert.ok(result.explanation.toLowerCase().includes('exact'))
})

test('6205-ZZ is incompatible when a rubber seal is explicitly required', () => {
  const result = assessCompatibility(requirement(), candidate({
    partNumber: '6205-ZZ',
    specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: 'ZZ', clearance: 'CN' },
  }))
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('SEAL_TYPE_MISMATCH'))
  const seal = result.fieldComparisons.find((entry) => entry.field === 'seal_type')
  assert.equal(seal?.status, 'mismatch')
})

test('6205-ZZ without an explicit seal requirement is an engineering-review alternative', () => {
  const result = assessCompatibility(
    requirement({ partNumber: '6205', specifications: { bore_mm: 25, od_mm: 52, width_mm: 15 } }),
    candidate({ partNumber: '6205-ZZ' }),
  )
  assert.equal(result.classification, 'potential_alternative')
  assert.ok(result.reasonCodes.includes('REQUEST_VARIANT_UNCONFIRMED'))
})

test('6206-2RS with a 30 mm bore is incompatible with a 25 mm bore request', () => {
  const result = assessCompatibility(requirement(), candidate({
    partNumber: '6206-2RS',
    specifications: { bore_mm: 30, od_mm: 62, width_mm: 16, seal_type: '2RS', clearance: 'CN' },
  }))
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('BORE_MM_MISMATCH'))
  assert.ok(result.reasonCodes.includes('BEARING_SERIES_MISMATCH'))
})

test('6205 with an unknown closure type is insufficient information', () => {
  const result = assessCompatibility(requirement(), candidate({
    partNumber: '6205',
    manufacturer: 'SKF',
    specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, clearance: 'CN' },
  }))
  assert.equal(result.classification, 'insufficient_information')
  assert.ok(result.reasonCodes.includes('MISSING_SPEC_SEAL_TYPE'))
  assert.ok(result.reasonCodes.includes('CANDIDATE_SPEC_INCOMPLETE'))
})

test('C3 vs unspecified clearance is a review case, never a violation', () => {
  const result = assessCompatibility(requirement(), candidate({
    partNumber: '6205-2RS/C3',
    specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'C3' },
  }))
  assert.equal(result.classification, 'potential_alternative')
  assert.ok(result.reasonCodes.includes('DESIGNATION_DIFFERS'))
})

test('C3 requested vs CN candidate is a clearance review case', () => {
  const result = assessCompatibility(
    requirement({ specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', clearance: 'C3' } }),
    candidate(),
  )
  assert.equal(result.classification, 'potential_alternative')
  assert.ok(result.reasonCodes.includes('CLEARANCE_MISMATCH_NEEDS_REVIEW'))
})

test('a named manufacturer is respected — NSK against an SKF request is never exact', () => {
  const result = assessCompatibility(
    requirement({ specifications: { bore_mm: 25, od_mm: 52, width_mm: 15, seal_type: '2RS', manufacturer: 'SKF' } }),
    candidate({ manufacturer: 'NSK' }),
  )
  assert.equal(result.classification, 'potential_alternative')
  assert.ok(result.reasonCodes.includes('MANUFACTURER_DIFFERS'))
})

test('sensor supply voltage AC vs DC is incompatible', () => {
  const result = assessCompatibility(
    {
      category: 'sensor',
      partNumber: 'E2E-X18MI8',
      specifications: { operating_voltage: '24 V DC', output_type: 'PNP', no_nc: 'NO', thread: 'M18' },
    },
    {
      category: 'sensor',
      partNumber: 'XS618B1PAL2',
      manufacturer: 'Schneider',
      specifications: { sensing_range_mm: 8, output_type: 'PNP', no_nc: 'NO', operating_voltage: '230 V AC', thread: 'M18' },
    },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('OPERATING_VOLTAGE_KIND_MISMATCH'))
})

test('a 12-24 V DC sensor covers a 24 V DC requirement', () => {
  const result = assessCompatibility(
    {
      category: 'sensor',
      partNumber: 'E2E-X18MI8',
      specifications: { operating_voltage: '24 V DC', output_type: 'PNP', no_nc: 'NO', thread: 'M18' },
    },
    {
      category: 'sensor',
      partNumber: 'E2E-X18MI8',
      manufacturer: 'Omron',
      specifications: { sensing_range_mm: 8, output_type: 'PNP', no_nc: 'NO', operating_voltage: '12-24 V DC', thread: 'M18' },
    },
  )
  assert.equal(result.classification, 'exact')
})

test('sensor PNP vs NPN output mismatch is incompatible', () => {
  const result = assessCompatibility(
    {
      category: 'sensor',
      partNumber: 'PR18-8DO',
      specifications: { output_type: 'PNP', operating_voltage: '24 V DC', thread: 'M18' },
    },
    {
      category: 'sensor',
      partNumber: 'PR18-8DO',
      manufacturer: 'Autonics',
      specifications: { output_type: 'NPN', operating_voltage: '24 V DC', thread: 'M18' },
    },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('OUTPUT_TYPE_MISMATCH'))
})

test('sensor with unrecorded voltage and output is insufficient information', () => {
  const result = assessCompatibility(
    {
      category: 'sensor',
      partNumber: 'E2E-X5ME1',
      specifications: { sensing_range_mm: 5, thread: 'M12' },
    },
    {
      category: 'sensor',
      partNumber: 'E2E-X5ME1',
      manufacturer: 'Omron',
      specifications: { sensing_range_mm: 5, thread: 'M12' },
    },
  )
  assert.equal(result.classification, 'insufficient_information')
  assert.ok(result.reasonCodes.includes('CANDIDATE_SPEC_INCOMPLETE'))
})

test('belt section A vs B is incompatible', () => {
  const result = assessCompatibility(
    { category: 'belt', partNumber: 'A-42', specifications: { belt_section: 'A', length_inches: 42 } },
    { category: 'belt', partNumber: 'B-52', manufacturer: 'Gates', specifications: { belt_section: 'B', length_inches: 52, top_width_mm: 16.5 } },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('BELT_SECTION_MISMATCH'))
})

test('belt length A-42 vs A-41 is incompatible (lengths differ)', () => {
  const result = assessCompatibility(
    { category: 'belt', partNumber: 'A-42', specifications: { belt_section: 'A', length_inches: 42 } },
    { category: 'belt', partNumber: 'A-41', manufacturer: 'Continental', specifications: { belt_section: 'A', length_inches: 41, top_width_mm: 13 } },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('LENGTH_INCHES_MISMATCH'))
})

test('valve coil voltage 24 V DC vs 230 V AC is incompatible', () => {
  const result = assessCompatibility(
    { category: 'valve', partNumber: '2V025-08 (24VDC)', specifications: { orifice: '1/4 inch', operating_voltage: '24 V DC', valve_function: 'NC' } },
    { category: 'valve', partNumber: '2V025-08 (230VAC)', manufacturer: 'Airtac', specifications: { orifice: '1/4 inch', operating_voltage: '230 V AC', valve_function: 'NC' } },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('OPERATING_VOLTAGE_KIND_MISMATCH'))
})

test('valve orifice 1/4 vs 1/2 inch is incompatible', () => {
  const result = assessCompatibility(
    { category: 'valve', partNumber: '2V025-08 (24VDC)', specifications: { orifice: '1/4 inch', operating_voltage: '24 V DC', valve_function: 'NC' } },
    { category: 'valve', partNumber: '8264-1/2', manufacturer: 'ASCO', specifications: { orifice: '1/2 inch', operating_voltage: '24 V DC', valve_function: 'NC' } },
  )
  assert.equal(result.classification, 'incompatible')
  assert.ok(result.reasonCodes.includes('ORIFICE_MISMATCH'))
})

test('category mismatch is incompatible before any spec comparison', () => {
  const result = assessCompatibility(
    requirement(),
    candidate({ category: 'sensor', partNumber: 'E2E-X18MI8', specifications: {} }),
  )
  assert.equal(result.classification, 'incompatible')
  assert.equal(result.reasonCodes[0], 'CATEGORY_MISMATCH')
})

test('bearing part numbers parse series, seal and clearance suffixes', () => {
  const parsed = parseBearingNumber('6205-2RS/C3')
  assert.equal(parsed.series, '6205')
  assert.equal(parsed.seal, '2RS')
  assert.equal(parsed.clearance, 'C3')
  const open = parseBearingNumber('22220-E1')
  assert.equal(open.series, '22220')
  assert.equal(open.seal, null)
})

test('belt designations parse section and length', () => {
  assert.deepEqual(parseBeltNumber('A-42'), { normalized: 'A-42', section: 'A', length: 42, lengthUnit: 'inch' })
  assert.deepEqual(parseBeltNumber('SPB-2360'), { normalized: 'SPB-2360', section: 'SPB', length: 2360, lengthUnit: 'mm' })
})
