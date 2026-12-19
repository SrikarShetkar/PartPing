/**
 * Category-specific specification metadata.
 *
 * These field tables are the single source of truth for three consumers:
 * the Gemini extraction prompt, the deterministic compatibility engine and the
 * inventory import normalizer. Keys match the seeded catalog JSONB.
 *
 * severity:
 *   - 'hard'  — a mismatch violates a mandatory technical requirement
 *               (classification: incompatible).
 *   - 'soft'  — a difference needs engineering review but is not a violation
 *               (classification: potential_alternative when it is the only
 *               difference).
 * identity: fields a candidate must have populated before a catalog match can
 * be called "exact" — a missing identity field yields insufficient_information.
 */

export type SpecKind = 'number' | 'enum' | 'voltage' | 'text'

export interface SpecFieldDef {
  key: string
  label: string
  kind: SpecKind
  severity: 'hard' | 'soft'
  identity: boolean
  /** Accepted spellings, normalized to the first entry (uppercase/compare keys). */
  aliases?: string[]
  unitHint?: string
}

export const CATEGORY_FIELDS: Record<string, SpecFieldDef[]> = {
  bearing: [
    { key: 'bore_mm', label: 'Bore diameter', kind: 'number', severity: 'hard', identity: true, unitHint: 'mm' },
    { key: 'od_mm', label: 'Outer diameter', kind: 'number', severity: 'hard', identity: true, unitHint: 'mm' },
    { key: 'width_mm', label: 'Width', kind: 'number', severity: 'hard', identity: true, unitHint: 'mm' },
    { key: 'seal_type', label: 'Closure / seal type', kind: 'enum', severity: 'hard', identity: true, aliases: ['2RS', 'RS', 'ZZ', '2Z', 'OPEN'] },
    { key: 'clearance', label: 'Internal clearance class', kind: 'enum', severity: 'soft', identity: false, aliases: ['CN', 'C2', 'C3', 'C4', 'NA'] },
  ],
  sensor: [
    { key: 'sensing_range_mm', label: 'Sensing distance', kind: 'number', severity: 'soft', identity: false, unitHint: 'mm' },
    { key: 'output_type', label: 'Output type', kind: 'enum', severity: 'hard', identity: true, aliases: ['PNP', 'NPN'] },
    { key: 'no_nc', label: 'NO/NC configuration', kind: 'enum', severity: 'hard', identity: true, aliases: ['NO', 'NC'] },
    { key: 'operating_voltage', label: 'Supply voltage', kind: 'voltage', severity: 'hard', identity: true },
    { key: 'thread', label: 'Housing / thread diameter', kind: 'enum', severity: 'hard', identity: true, aliases: ['M8', 'M12', 'M18', 'M30'] },
    { key: 'connector_type', label: 'Connector type', kind: 'text', severity: 'soft', identity: false },
  ],
  belt: [
    { key: 'belt_section', label: 'Belt profile / section', kind: 'enum', severity: 'hard', identity: true, aliases: ['A', 'B', 'C', 'D', 'SPZ', 'SPA', 'SPB', 'SPC'] },
    { key: 'length_inches', label: 'Length', kind: 'number', severity: 'hard', identity: true, unitHint: 'inch (designation)' },
    { key: 'length_measurement_standard', label: 'Length measurement standard', kind: 'text', severity: 'soft', identity: false },
    { key: 'top_width_mm', label: 'Top width', kind: 'number', severity: 'soft', identity: false, unitHint: 'mm' },
    { key: 'material', label: 'Material / cord type', kind: 'text', severity: 'soft', identity: false },
  ],
  valve: [
    { key: 'orifice', label: 'Port size', kind: 'text', severity: 'hard', identity: true },
    { key: 'thread_standard', label: 'Thread standard', kind: 'text', severity: 'soft', identity: false },
    { key: 'operating_voltage', label: 'Operating voltage', kind: 'voltage', severity: 'hard', identity: true },
    { key: 'valve_function', label: 'Valve configuration', kind: 'enum', severity: 'hard', identity: true, aliases: ['NC', 'NO'] },
    { key: 'pressure_range', label: 'Pressure range', kind: 'text', severity: 'soft', identity: false },
    { key: 'fluid_compatibility', label: 'Fluid compatibility', kind: 'text', severity: 'soft', identity: false },
  ],
  other: [],
}

export function specFieldsFor(category: string): SpecFieldDef[] {
  return CATEGORY_FIELDS[category] ?? []
}

export function isSpecField(category: string, key: string): boolean {
  return specFieldsFor(category).some((field) => field.key === key)
}

// ---------------------------------------------------------------------------
// Unit parsing and normalization helpers
// ---------------------------------------------------------------------------

export interface VoltageSpec {
  kind: 'AC' | 'DC'
  min: number
  max: number
  text: string
}

/** Parses "12-24 V DC", "24VDC", "230 V AC", "10…30VDC" into a range. */
export function parseVoltage(value: string | number | null | undefined): VoltageSpec | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  if (text.length === 0) return null

  const kind = /\bAC\b/i.test(text) ? 'AC' : /\bDC\b/i.test(text) ? 'DC' : null
  if (!kind) {
    // A bare number like "24" is only meaningful with a kind; treat as DC volts
    // when followed by V without AC/DC? Stay conservative: not parseable.
    const bare = text.match(/^(\d+(?:\.\d+)?)\s*V$/i)
    if (!bare) return null
    return { kind: 'DC', min: Number(bare[1]), max: Number(bare[1]), text }
  }

  const numbers = text.match(/\d+(?:\.\d+)?/g)
  if (!numbers || numbers.length === 0) return null
  const values = numbers.map(Number)
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { kind, min, max, text }
}

/** True when a candidate supply range covers the requested operating point. */
export function voltageCovers(candidate: VoltageSpec, required: VoltageSpec): boolean {
  if (candidate.kind !== required.kind) return false
  return required.min >= candidate.min - 0.01 && required.max <= candidate.max + 0.01
}

const FRACTIONAL_INCHES: Record<string, number> = {
  '1/8': 0.125,
  '1/4': 0.25,
  '3/8': 0.375,
  '1/2': 0.5,
  '5/8': 0.625,
  '3/4': 0.75,
  '7/8': 0.875,
  '1': 1,
}

/** Parses "1/4 inch", '1/4"', "G 1/4", "8mm orifice" into a comparable size. */
export function parsePortSize(value: string | number | null | undefined): {
  inches: number | null
  mm: number | null
  text: string
} | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  if (text.length === 0) return null

  const fraction = text.match(/(\d+\s*\/\s*\d+)/)
  if (fraction) {
    const key = (fraction[1] ?? '').replace(/\s+/g, '')
    const inches = FRACTIONAL_INCHES[key]
    if (inches !== undefined) return { inches, mm: null, text }
  }

  const mm = text.match(/(\d+(?:\.\d+)?)\s*mm/i)
  if (mm) return { inches: null, mm: Number(mm[1]), text }

  const inchesOnly = text.match(/^(\d+(?:\.\d+)?)\s*(?:in|inch|")$/i)
  if (inchesOnly) return { inches: Number(inchesOnly[1]), mm: null, text }

  return null
}

/** Normalizes enum-like values (seal types, output types, sections, threads). */
export function normalizeEnumValue(raw: string | number | null | undefined, aliases?: string[]): string | null {
  if (raw === null || raw === undefined) return null
  const text = String(raw).trim()
  if (text.length === 0) return null
  const collapsed = text.toUpperCase().replace(/\s+/g, '')
  const candidates = aliases ?? []
  for (const alias of candidates) {
    if (collapsed === alias.toUpperCase().replace(/\s+/g, '')) return alias
  }
  return text
}

export function parseNumberValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  const text = raw.trim()
  if (text.length === 0) return null
  const match = text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/)
  if (!match) return null
  const value = Number(match[0])
  return Number.isFinite(value) ? value : null
}

/** mm ↔ inch conversion (unit normalization; same measurement standard only). */
export function mmToInches(mm: number): number {
  return mm / 25.4
}

export function inchesToMm(inches: number): number {
  return inches * 25.4
}
