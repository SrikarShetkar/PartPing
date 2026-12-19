import { normalizePartNumber } from '../../schemas/part.js'

/**
 * Deterministic part-number parsing.
 *
 * Part numbers carry technical meaning (bearing series, seal suffix, clearance
 * suffix, belt section and length). These parsers extract that meaning so the
 * compatibility engine can compare variants without inventing data: every
 * derived field comes from the part number string itself.
 */

export interface BearingNumberInfo {
  normalized: string
  series: string | null // e.g. 6205
  seal: string | null // 2RS | ZZ | OPEN
  clearance: string | null // CN | C3 | ...
}

const SEAL_ALIASES: Record<string, string> = {
  '2RS': '2RS',
  RS: '2RS',
  LLU: '2RS',
  '2RSH': '2RS',
  LLB: '2RS',
  DDU: '2RS',
  '2Z': 'ZZ',
  ZZ: 'ZZ',
  Z: 'ZZ',
  FF: 'ZZ',
}

const CLEARANCE_VALUES = ['C1', 'C2', 'CN', 'C3', 'C4', 'C5', 'P0', 'P6', 'P5']

/**
 * Parses deep-groove and similar numeric bearing designations:
 * "6205-2RS/C3", "6205 2RS", "6205-ZZ", "6205", "6305-2RS".
 */
export function parseBearingNumber(raw: string | null | undefined): BearingNumberInfo {
  const normalized = normalizePartNumber(raw ?? '')
  const info: BearingNumberInfo = { normalized, series: null, seal: null, clearance: null }
  if (!normalized) return info

  const match = normalized.match(/^(\d{4,5})(?:-((?:[A-Z0-9/]+?))?)?(?:\/([A-Z0-9/]+))?$/)
  if (!match) return info
  info.series = match[1] ?? null
  if (info.series === undefined) info.series = null

  const suffix = (match[2] ?? '').replace(/^-/, '')
  if (suffix.length > 0) {
    const parts = suffix.split('/').filter((part) => part.length > 0)
    for (const part of parts) {
      const seal = SEAL_ALIASES[part]
      if (seal) {
        info.seal = seal
        continue
      }
      if (CLEARANCE_VALUES.includes(part)) {
        info.clearance = part
        continue
      }
      if (/^(OPEN|UNSEALED)$/.test(part)) info.seal = 'OPEN'
    }
  }

  const trailing = (match[3] ?? '') as string
  if (CLEARANCE_VALUES.includes(trailing)) info.clearance = trailing

  return info
}

export interface BeltNumberInfo {
  normalized: string
  section: string | null // A | B | C | SPZ | SPA | SPB | SPC
  length: number | null // designation number (classical: inches, wedge: mm)
  lengthUnit: 'inch' | 'mm' | null
}

/**
 * Parses classical V-belt designations ("A-42", "B 52") and wedge/RFC belts
 * ("SPB-2360", "SPZ-1250"). Classical numbers are inch designations; SP
 * profiles use millimetre reference lengths.
 */
export function parseBeltNumber(raw: string | null | undefined): BeltNumberInfo {
  const normalized = normalizePartNumber(raw ?? '')
  const info: BeltNumberInfo = { normalized, section: null, length: null, lengthUnit: null }
  if (!normalized) return info

  const wedge = normalized.match(/^(SP[A-Z])-?(\d{3,4})$/)
  if (wedge) {
    return {
      normalized,
      section: wedge[1] ?? null,
      length: Number(wedge[2] ?? 0),
      lengthUnit: 'mm',
    }
  }

  const classical = normalized.match(/^([A-D])-?(\d{2,3})$/)
  if (classical) {
    return {
      normalized,
      section: classical[1] ?? null,
      length: Number(classical[2] ?? 0),
      lengthUnit: 'inch',
    }
  }

  return info
}
