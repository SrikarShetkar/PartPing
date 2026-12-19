import type { PartCategory } from '../../types/dto.js'
import { normalizePartNumber } from '../../schemas/part.js'
import {
  CATEGORY_FIELDS,
  normalizeEnumValue,
  parseNumberValue,
  parsePortSize,
  parseVoltage,
  voltageCovers,
  type SpecFieldDef,
} from './specs.js'
import { parseBearingNumber, parseBeltNumber } from './partNumbers.js'

/**
 * Deterministic technical compatibility engine.
 *
 * Classification contract:
 *  - exact:                    the candidate satisfies every mandatory
 *                              requirement the request states AND has its own
 *                              identity fields populated AND the requested
 *                              manufacturer (when specified) matches.
 *  - potential_alternative:    differences need engineering approval
 *                              (clearance, brand substitution, unconfirmed
 *                              request-side variant…). Never auto-approved.
 *  - incompatible:             a mandatory requirement is violated.
 *  - insufficient_information: a mandatory requirement cannot be verified
 *                              because a specification is missing/ambiguous.
 *
 * Textual similarity is NEVER used as proof of compatibility — the part number
 * and the specification fields decide.
 */

export type CompatibilityClassification =
  | 'exact'
  | 'potential_alternative'
  | 'incompatible'
  | 'insufficient_information'

export interface MatchRequirement {
  category: PartCategory | null
  partNumber: string | null
  specifications: Record<string, string | number | null>
}

export interface MatchCandidate {
  category: PartCategory
  partNumber: string
  manufacturer: string | null
  specifications: Record<string, string | number | null>
}

export type FieldStatus = 'match' | 'mismatch' | 'missing_on_candidate' | 'not_assessed'

export interface FieldComparison {
  field: string
  label: string
  requested: string
  candidate: string
  status: FieldStatus
  note?: string
}

export interface CompatibilityAssessment {
  classification: CompatibilityClassification
  reasonCodes: string[]
  explanation: string
  fieldComparisons: FieldComparison[]
  partNumberMatch: boolean
}

function formatValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

/** Merges explicit specs with the meaning carried by the part number itself. */
function mergeSpecs(
  category: PartCategory,
  partNumber: string | null,
  specs: Record<string, string | number | null>,
): Record<string, string | number | null> {
  const merged: Record<string, string | number | null> = { ...specs }
  if (category === 'bearing' && partNumber) {
    const parsed = parseBearingNumber(partNumber)
    if (parsed.seal && merged.seal_type === undefined) merged.seal_type = parsed.seal
    if (parsed.clearance && merged.clearance === undefined) merged.clearance = parsed.clearance
  }
  if (category === 'belt' && partNumber) {
    const parsed = parseBeltNumber(partNumber)
    if (parsed.section && merged.belt_section === undefined) merged.belt_section = parsed.section
    if (parsed.length !== null && parsed.lengthUnit === 'inch' && merged.length_inches === undefined) {
      merged.length_inches = parsed.length
    }
  }
  return merged
}

function compareField(
  field: SpecFieldDef,
  requestedRaw: string | number | null,
  candidateRaw: string | number | null,
): { status: FieldStatus; reasonCode?: string; note?: string } {
  switch (field.kind) {
    case 'number': {
      const requested = parseNumberValue(requestedRaw)
      const candidate = parseNumberValue(candidateRaw)
      if (requested === null || candidate === null) return { status: 'not_assessed' }
      const epsilon = 0.01
      if (Math.abs(requested - candidate) <= epsilon) return { status: 'match' }
      return {
        status: 'mismatch',
        reasonCode: `${field.key.toUpperCase()}_MISMATCH`,
        note: `requested ${field.label.toLowerCase()} ${requested}, candidate has ${candidate}`,
      }
    }
    case 'enum': {
      const requested = normalizeEnumValue(requestedRaw, field.aliases)
      const candidate = normalizeEnumValue(candidateRaw, field.aliases)
      if (requested === null || candidate === null) return { status: 'not_assessed' }
      if (requested === candidate) return { status: 'match' }
      return {
        status: 'mismatch',
        reasonCode: `${field.key.toUpperCase()}_MISMATCH`,
        note: `requested ${requested}, candidate has ${candidate}`,
      }
    }
    case 'voltage': {
      const requested = parseVoltage(requestedRaw)
      const candidate = parseVoltage(candidateRaw)
      if (requested === null || candidate === null) return { status: 'not_assessed' }
      if (voltageCovers(candidate, requested)) return { status: 'match' }
      if (candidate.kind !== requested.kind) {
        return {
          status: 'mismatch',
          reasonCode: `${field.key.toUpperCase()}_KIND_MISMATCH`,
          note: `requested ${requested.kind} supply, candidate is ${candidate.kind}`,
        }
      }
      return {
        status: 'mismatch',
        reasonCode: `${field.key.toUpperCase()}_NOT_SUPPORTED`,
        note: `requested ${requested.text}, candidate supplies ${candidate.text}`,
      }
    }
    case 'text':
    default: {
      // Port sizes normalize to comparable inch/mm values when possible.
      if (field.key === 'orifice') {
        const requested = parsePortSize(requestedRaw)
        const candidate = parsePortSize(candidateRaw)
        if (requested && candidate) {
          if (requested.inches !== null && candidate.inches !== null) {
            return Math.abs(requested.inches - candidate.inches) < 0.001
              ? { status: 'match' }
              : {
                  status: 'mismatch',
                  reasonCode: 'ORIFICE_MISMATCH',
                  note: `requested ${requested.text}, candidate has ${candidate.text}`,
                }
          }
          if (requested.mm !== null && candidate.mm !== null) {
            return Math.abs(requested.mm - candidate.mm) < 0.01
              ? { status: 'match' }
              : {
                  status: 'mismatch',
                  reasonCode: 'ORIFICE_MISMATCH',
                  note: `requested ${requested.text}, candidate has ${candidate.text}`,
                }
          }
        }
      }
      const requestedText = formatValue(requestedRaw).trim()
      const candidateText = formatValue(candidateRaw).trim()
      if (requestedText.length === 0 || candidateText.length === 0) return { status: 'not_assessed' }
      const canonical = (value: string) => value.toUpperCase().replace(/[\s_-]+/g, '')
      if (canonical(requestedText) === canonical(candidateText)) return { status: 'match' }
      return {
        status: 'mismatch',
        reasonCode: `${field.key.toUpperCase()}_MISMATCH`,
        note: `requested "${requestedText}", candidate has "${candidateText}"`,
      }
    }
  }
}

export function assessCompatibility(
  requirement: MatchRequirement,
  candidate: MatchCandidate,
): CompatibilityAssessment {
  const reasonCodes: string[] = []
  const fieldComparisons: FieldComparison[] = []
  const explanationParts: string[] = []

  // --- Category gate -------------------------------------------------------
  if (requirement.category && candidate.category !== requirement.category) {
    return {
      classification: 'incompatible',
      reasonCodes: ['CATEGORY_MISMATCH'],
      explanation: `Candidate is a ${candidate.category}; the request asks for a ${requirement.category}.`,
      fieldComparisons: [],
      partNumberMatch: false,
    }
  }

  const category = requirement.category ?? candidate.category
  const fields = CATEGORY_FIELDS[category] ?? []
  const requestedSpecs = mergeSpecs(category, requirement.partNumber, requirement.specifications ?? {})
  const candidateSpecs = mergeSpecs(candidate.category, candidate.partNumber, candidate.specifications ?? {})

  let hasHardMismatch = false
  let hasSoftDifference = false
  let missingIdentityOnCandidate = false
  let missingMandatoryOnCandidate = false

  // --- Field-by-field comparison -------------------------------------------
  for (const field of fields) {
    const requestedRaw = requestedSpecs[field.key] ?? null
    const candidateRaw = candidateSpecs[field.key] ?? null
    const requestedPresent = requestedRaw !== null && requestedRaw !== undefined && formatValue(requestedRaw).length > 0
    const candidatePresent = candidateRaw !== null && candidateRaw !== undefined && formatValue(candidateRaw).length > 0

    const comparison: FieldComparison = {
      field: field.key,
      label: field.label,
      requested: requestedPresent ? formatValue(requestedRaw) : '—',
      candidate: candidatePresent ? formatValue(candidateRaw) : '—',
      status: 'not_assessed',
    }

    if (!requestedPresent) {
      // Requirement does not constrain this field. For variant-defining
      // identity fields the candidate may still differ from the *implicit*
      // variant, which is surfaced as a review note, not a violation.
      if (candidatePresent && field.identity && category === 'bearing' && field.key === 'seal_type' && requirement.partNumber) {
        const requestedSeal = parseBearingNumber(requirement.partNumber).seal
        if (!requestedSeal) {
          comparison.note = `Request does not specify a seal type; candidate is ${formatValue(candidateRaw)} — confirm the required variant.`
          hasSoftDifference = true
          reasonCodes.push('REQUEST_VARIANT_UNCONFIRMED')
        }
      }
      fieldComparisons.push(comparison)
      continue
    }

    if (!candidatePresent) {
      comparison.status = 'missing_on_candidate'
      if (field.identity || field.severity === 'hard') {
        reasonCodes.push(`MISSING_SPEC_${field.key.toUpperCase()}`)
        if (field.identity) missingIdentityOnCandidate = true
        missingMandatoryOnCandidate = true
        comparison.note = 'Mandatory for the configured matching rules — missing on this candidate.'
      }
      fieldComparisons.push(comparison)
      continue
    }

    const result = compareField(field, requestedRaw, candidateRaw)
    comparison.status = result.status
    if (result.note) comparison.note = result.note
    fieldComparisons.push(comparison)

    if (result.status === 'mismatch') {
      const code = result.reasonCode ?? `${field.key.toUpperCase()}_MISMATCH`
      if (field.severity === 'hard') {
        hasHardMismatch = true
        reasonCodes.push(code)
        explanationParts.push(`${field.label} mismatch (${result.note}).`)
      } else {
        hasSoftDifference = true
        reasonCodes.push(`${code}_NEEDS_REVIEW`)
        explanationParts.push(`${field.label} differs (${result.note}) — engineering review required.`)
      }
    }
  }

  // --- Manufacturer requirement --------------------------------------------
  const requiredManufacturer = (requirement.specifications?.manufacturer ?? null) as string | null
  const requestedManufacturer = requiredManufacturer && formatValue(requiredManufacturer).length > 0
    ? formatValue(requiredManufacturer)
    : null
  const manufacturerMatches = requestedManufacturer
    ? candidate.manufacturer !== null &&
      candidate.manufacturer.toUpperCase().includes(requestedManufacturer.toUpperCase())
    : null
  if (manufacturerMatches === false) {
    hasSoftDifference = true
    reasonCodes.push('MANUFACTURER_DIFFERS')
    explanationParts.push(
      `Request names ${requestedManufacturer}; candidate is from ${candidate.manufacturer ?? 'an unknown maker'} — brand substitution needs approval.`,
    )
  }

  // --- Part-number identity -------------------------------------------------
  const requestedNormalized = requirement.partNumber ? normalizePartNumber(requirement.partNumber) : ''
  const candidateNormalized = normalizePartNumber(candidate.partNumber)
  const partNumberMatch = requestedNormalized.length > 0 && requestedNormalized === candidateNormalized

  if (!partNumberMatch && category === 'bearing' && requestedNormalized && candidateNormalized) {
    const requestedSeries = parseBearingNumber(requestedNormalized).series
    const candidateSeries = parseBearingNumber(candidateNormalized).series
    if (requestedSeries && candidateSeries && requestedSeries !== candidateSeries) {
      hasHardMismatch = true
      reasonCodes.push('BEARING_SERIES_MISMATCH')
      explanationParts.push(
        `Bearing series ${candidateSeries} differs from the requested ${requestedSeries} — dimensions differ by design.`,
      )
    }
  }
  if (!partNumberMatch && category === 'belt' && requestedNormalized && candidateNormalized) {
    const requestedBelt = parseBeltNumber(requestedNormalized)
    const candidateBelt = parseBeltNumber(candidateNormalized)
    if (requestedBelt.section && candidateBelt.section && requestedBelt.section !== candidateBelt.section) {
      hasHardMismatch = true
      reasonCodes.push('BELT_SECTION_MISMATCH')
      explanationParts.push(
        `Belt section ${candidateBelt.section} differs from the requested ${requestedBelt.section}.`,
      )
    }
  }
  if (requestedNormalized.length > 0 && !partNumberMatch) {
    reasonCodes.push('PART_NUMBER_DIFFERS')
    explanationParts.push(
      `Catalogue number ${candidate.partNumber} differs from the requested ${requirement.partNumber}.`,
    )
    // Identical specifications under a different designation still need a
    // human to confirm the numbers are interchangeable labelling, not a
    // different variant.
    if (!hasHardMismatch && !hasSoftDifference) {
      hasSoftDifference = true
      reasonCodes.push('DESIGNATION_DIFFERS')
    }
  }

  // --- Sufficient information ------------------------------------------------
  const candidateHasIdentity = fields
    .filter((field) => field.identity)
    .every((field) => {
      const raw = candidateSpecs[field.key] ?? null
      return raw !== null && raw !== undefined && formatValue(raw).length > 0
    })
  if (!candidateHasIdentity) {
    reasonCodes.push('CANDIDATE_SPEC_INCOMPLETE')
    explanationParts.push('Candidate is missing specification fields that are mandatory for an exact match.')
  }

  // --- Final classification ---------------------------------------------------
  let classification: CompatibilityClassification
  if (hasHardMismatch) {
    classification = 'incompatible'
  } else if (missingMandatoryOnCandidate || missingIdentityOnCandidate || !candidateHasIdentity) {
    classification = 'insufficient_information'
  } else if (partNumberMatch && manufacturerMatches !== false && !hasSoftDifference) {
    classification = 'exact'
  } else {
    classification = 'potential_alternative'
  }

  const lead = (() => {
    switch (classification) {
      case 'exact':
        return 'Exact catalogue match: every mandatory requirement checked so far is satisfied.'
      case 'potential_alternative':
        return 'Potential alternative: differences require engineering approval before use.'
      case 'incompatible':
        return 'Incompatible: a mandatory technical requirement is violated.'
      case 'insufficient_information':
        return 'Insufficient information: the candidate cannot be verified against the mandatory requirements.'
    }
  })()

  const explanation =
    fieldComparisons.length > 0 || explanationParts.length > 0
      ? `${lead}${explanationParts.length > 0 ? ` ${explanationParts.join(' ')}` : ''}${
          classification === 'exact'
            ? ' A catalogue match is not a guarantee of fitness for installation — confirm with your maintenance standard.'
            : ''
        }`
      : lead

  return {
    classification,
    reasonCodes,
    explanation,
    fieldComparisons,
    partNumberMatch,
  }
}
