import Papa from 'papaparse'
import readXlsxFile from 'read-excel-file/node'
import { env } from '../../config/env.js'
import { HttpError } from '../../utils/HttpError.js'

/**
 * Deterministic CSV / XLSX parsing for inventory ingestion.
 *
 * Both formats are parsed locally — no AI involvement at this stage. File size
 * and row-count limits are enforced before any content is interpreted.
 */

export interface ParsedTable {
  headers: string[]
  rows: Array<Record<string, string>>
  sourceType: 'csv' | 'excel'
}

export type SourceType = 'csv' | 'excel'

export function detectSourceType(filename: string, mimeType?: string): SourceType | null {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.csv') || lower.endsWith('.txt') || mimeType === 'text/csv') return 'csv'
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'excel'
  return null
}

function normalizeHeader(header: string, index: number): string {
  const trimmed = header.trim()
  return trimmed.length > 0 ? trimmed : `Column ${index + 1}`
}

function buildTable(
  headerRow: unknown[],
  dataRows: unknown[][],
): { headers: string[]; rows: Array<Record<string, string>> } {
  const headers = headerRow.map((header, index) => normalizeHeader(String(header ?? ''), index))
  const seen = new Map<string, number>()
  const uniqueHeaders = headers.map((header) => {
    const count = seen.get(header) ?? 0
    seen.set(header, count + 1)
    return count === 0 ? header : `${header} (${count + 1})`
  })

  const rows: Array<Record<string, string>> = []
  for (const raw of dataRows) {
    const row: Record<string, string> = {}
    uniqueHeaders.forEach((header, index) => {
      const value = raw[index]
      row[header] = value === null || value === undefined ? '' : String(value).trim()
    })
    rows.push(row)
  }
  return { headers: uniqueHeaders, rows }
}

function isBlankRow(row: Record<string, string>): boolean {
  return Object.values(row).every((value) => value.length === 0)
}

export async function parseInventoryTable(
  buffer: Buffer,
  filename: string,
  mimeType?: string,
): Promise<ParsedTable> {
  const maxBytes = env.IMPORT_MAX_FILE_KB * 1024
  if (buffer.length === 0) {
    throw new HttpError(422, 'INVALID_FILE', 'The uploaded file is empty.')
  }
  if (buffer.length > maxBytes) {
    throw new HttpError(
      422,
      'FILE_TOO_LARGE',
      `File exceeds the ${env.IMPORT_MAX_FILE_KB} KB import limit.`,
    )
  }

  const source = detectSourceType(filename, mimeType)
  if (!source) {
    throw new HttpError(
      422,
      'INVALID_FILE',
      'Unsupported file type. Upload a CSV (.csv) or Excel (.xlsx / .xls) export.',
    )
  }

  let headers: string[]
  let dataRows: Array<Record<string, string>>

  if (source === 'csv') {
    const parsed = Papa.parse<string[]>(buffer.toString('utf8'), {
      header: false,
      skipEmptyLines: 'greedy',
      delimiter: '',
    })
    const data = (parsed.data ?? []).filter((row) => Array.isArray(row) && row.length > 0)
    if (data.length === 0) {
      throw new HttpError(422, 'INVALID_FILE', 'No rows found in the CSV file.')
    }
    const table = buildTable(data[0] ?? [], (data.slice(1) as unknown[][]) as unknown[][])
    headers = table.headers
    dataRows = table.rows
  } else {
    let rows: unknown[][]
    try {
      // v9 returns [{ sheet, data: rows }]; older typings claim bare rows.
      // Accept both shapes.
      const result = (await readXlsxFile(buffer)) as unknown as unknown
      if (
        Array.isArray(result) &&
        result.length > 0 &&
        Array.isArray((result[0] as { data?: unknown } | null)?.data)
      ) {
        rows = ((result[0] as { data: unknown[][] }).data ?? []) as unknown[][]
      } else {
        rows = result as unknown[][]
      }
    } catch {
      throw new HttpError(
        422,
        'INVALID_FILE',
        'The workbook could not be read. Export the sheet as CSV or a valid .xlsx file.',
      )
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new HttpError(422, 'INVALID_FILE', 'No rows found in the workbook.')
    }
    const table = buildTable(rows[0] ?? [], rows.slice(1))
    headers = table.headers
    dataRows = table.rows
  }

  const meaningful = dataRows.filter((row) => !isBlankRow(row))
  if (meaningful.length === 0) {
    throw new HttpError(422, 'INVALID_FILE', 'The file contains headers but no data rows.')
  }
  if (meaningful.length > env.IMPORT_MAX_ROWS) {
    throw new HttpError(
      422,
      'FILE_TOO_LARGE',
      `File has ${meaningful.length} rows — the import limit is ${env.IMPORT_MAX_ROWS}.`,
    )
  }

  return { headers, rows: meaningful, sourceType: source }
}
