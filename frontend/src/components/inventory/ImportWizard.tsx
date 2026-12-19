import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  RotateCcw,
  UploadCloud,
} from 'lucide-react'
import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'
import { Badge } from '../ui/Badge'
import { Notice } from '../ui/Notice'
import { Table, TBody, TD, TH, THead } from '../ui/Table'
import { ImportDropzone } from './ImportDropzone'
import { importApi, ApiError } from '../../services/api'
import { useOrganizations } from '../../features/organizations/OrganizationContext'
import type {
  ImportConfirmRow,
  ImportPreview,
  ImportRecord,
  NormalizedImportRow,
  PartCategory,
} from '../../types/api'
import { formatDateTime, formatINR, formatNumber } from '../../utils/format'
import { cn } from '../../utils/cn'

const categoryOptions: Array<{ value: PartCategory; label: string }> = [
  { value: 'bearing', label: 'Bearing' },
  { value: 'sensor', label: 'Sensor' },
  { value: 'belt', label: 'Belt' },
  { value: 'valve', label: 'Valve' },
  { value: 'other', label: 'Other' },
]

interface RowState {
  action: 'import' | 'skip'
  category: PartCategory
  manufacturer: string
  partNumber: string
  partName: string
  quantity: string
  unitPrice: string
}

function toRowState(row: NormalizedImportRow): RowState | null {
  if (!row.normalized) return null
  return {
    action: row.status === 'rejected' ? 'skip' : 'import',
    category: row.normalized.category ?? 'other',
    manufacturer: row.normalized.manufacturer ?? '',
    partNumber: row.normalized.partNumber ?? '',
    partName: row.normalized.partName ?? '',
    quantity: row.normalized.quantity !== null ? String(row.normalized.quantity) : '',
    unitPrice: row.normalized.unitPrice !== null ? String(row.normalized.unitPrice) : '',
  }
}

/**
 * Upload → preview → review → confirm. The preview comes from the backend
 * parser (deterministic CSV/XLSX handling with optional Gemini assistance for
 * ambiguous columns and unreadable descriptions); the user reviews and edits
 * rows, and only the confirmed rows are written.
 */
export function ImportWizard() {
  const { selectedOrganization, selectedOrganizationId } = useOrganizations()
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [rows, setRows] = useState<Record<number, RowState>>({})
  const [confirming, setConfirming] = useState(false)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportRecord | null>(null)

  const rowList = useMemo(() => preview?.rows ?? [], [preview])

  const upload = async (file: File) => {
    if (!selectedOrganizationId) {
      setUploadError(
        'Select an organization first — imports are attributed to the selected organization.',
      )
      return
    }
    setUploading(true)
    setUploadError(null)
    setPreview(null)
    setResult(null)
    setRows({})
    try {
      const response = await importApi.preview(file, selectedOrganizationId)
      setPreview(response)
      const initial: Record<number, RowState> = {}
      for (const row of response.rows) {
        const state = toRowState(row)
        if (state) initial[row.rowNumber] = state
      }
      setRows(initial)
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : 'Could not parse the file.')
    } finally {
      setUploading(false)
    }
  }

  const updateRow = (rowNumber: number, patch: Partial<RowState>) => {
    setRows((current) => {
      const existing = current[rowNumber]
      if (!existing) return current
      return { ...current, [rowNumber]: { ...existing, ...patch } }
    })
  }

  const confirm = async () => {
    if (!preview) return
    setConfirming(true)
    setConfirmError(null)
    try {
      const payload: Array<ImportConfirmRow> = rowList
        .filter((row) => rows[row.rowNumber])
        .map((row) => {
          const state = rows[row.rowNumber]
          if (state === undefined || !row.normalized) {
            return { rowNumber: row.rowNumber, action: 'skip' as const, category: 'other' as PartCategory }
          }
          return {
            rowNumber: row.rowNumber,
            action: state.action,
            category: state.category,
            manufacturer: state.manufacturer.trim() || null,
            partNumber: state.partNumber.trim() || null,
            partName: state.partName.trim() || null,
            specifications: row.normalized.specifications,
            quantity: state.quantity.trim().length > 0 ? Number(state.quantity) : null,
            unitPrice: state.unitPrice.trim().length > 0 ? Number(state.unitPrice) : null,
          }
        })
      const response = await importApi.confirm({ importId: preview.importId, rows: payload })
      setResult(response.import)
      if (!response.alreadyCompleted) {
        setPreview(null)
        setRows({})
      }
    } catch (err) {
      setConfirmError(err instanceof ApiError ? err.message : 'Could not confirm the import.')
    } finally {
      setConfirming(false)
    }
  }

  const importableCount = Object.values(rows).filter(
    (row) => row.action === 'import' && row.partNumber.trim().length > 0,
  ).length

  return (
    <div className="space-y-4">
      <Panel
        eyebrow={selectedOrganization ? `Importing for ${selectedOrganization.name}` : 'Import'}
        title="Upload inventory file"
        action={<Badge tone="outline">Review before anything is written</Badge>}
      >
        <ImportDropzone onFile={upload} disabled={!selectedOrganizationId} uploading={uploading} />
        {!selectedOrganizationId ? (
          <Notice tone="info" className="mt-3">
            Select an organization first — imports are attributed to the selected organization.
          </Notice>
        ) : null}
        {uploadError ? (
          <Notice tone="critical" title="The file was not accepted" className="mt-3">
            {uploadError}
          </Notice>
        ) : null}
      </Panel>

      {preview ? (
        <Panel
          eyebrow={`Preview · ${preview.filename} · ${preview.sourceType.toUpperCase()}`}
          title="Review normalized rows"
          noPadding
          action={
            <div className="flex items-center gap-1.5 pr-2">
              <Badge tone="teal">{preview.counts.ok} ready</Badge>
              <Badge tone="amber">{preview.counts.needsReview} need review</Badge>
              <Badge tone="red">{preview.counts.rejected} rejected</Badge>
            </div>
          }
        >
          <div className="space-y-2 border-b border-slate-100 px-4 py-3">
            <p className="text-[11px] text-slate-500">
              Detected columns — description: <span className="font-mono">{preview.mapping.description ?? 'none'}</span>,
              quantity: <span className="font-mono">{preview.mapping.quantity ?? 'none'}</span>, rate:{' '}
              <span className="font-mono">{preview.mapping.rate ?? 'none'}</span>
              {preview.mapping.partNumber ? (
                <>
                  , part number: <span className="font-mono">{preview.mapping.partNumber}</span>
                </>
              ) : null}
              {preview.mapping.manufacturer ? (
                <>
                  , make: <span className="font-mono">{preview.mapping.manufacturer}</span>
                </>
              ) : null}
              {preview.mapping.aiAssisted ? ' · Gemini assisted with ambiguous headers' : ''}
            </p>
            {preview.notes.map((note) => (
              <p key={note} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-deep">
                <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                {note}
              </p>
            ))}
          </div>

          <Table fixed minWidth={1100}>
            <THead>
              <tr>
                <TH className="w-[4%]">#</TH>
                <TH className="w-[22%]">Original record</TH>
                <TH className="w-[14%]">Part number</TH>
                <TH className="w-[8%]">Category</TH>
                <TH className="w-[9%]">Make</TH>
                <TH className="w-[7%] text-right">Qty</TH>
                <TH className="w-[8%] text-right">Rate</TH>
                <TH className="w-[28%]">Issues / duplicates</TH>
              </tr>
            </THead>
            <TBody>
              {rowList.map((row) => {
                const state = rows[row.rowNumber]
                const isRejected = row.status === 'rejected' || !state
                const issues = row.issues
                return (
                  <tr
                    key={row.rowNumber}
                    className={cn(
                      'align-top transition-colors',
                      isRejected ? 'bg-slate-50/70' : 'hover:bg-slate-50/50',
                    )}
                  >
                    <TD className="font-mono text-[11px] text-slate-400">{row.rowNumber}</TD>
                    <TD>
                      <p className="font-mono text-[11px] text-navy-800">
                        {row.original[preview.mapping.description ?? ''] ??
                          Object.values(row.original)[0] ??
                          '—'}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {Object.entries(row.original)
                          .filter(([key]) => key !== preview.mapping.description)
                          .slice(0, 3)
                          .map(([key, value]) => `${key}: ${value}`)
                          .join(' · ')}
                      </p>
                    </TD>
                    <TD>
                      {state ? (
                        <input
                          type="text"
                          value={state.partNumber}
                          onChange={(event) => updateRow(row.rowNumber, { partNumber: event.target.value })}
                          className={cn(
                            'input-base px-2 py-1 font-mono text-[11px]',
                            state.partNumber.trim().length === 0 && 'border-amber-300 bg-amber-50',
                          )}
                          aria-label={`Part number for row ${row.rowNumber}`}
                        />
                      ) : (
                        <span className="text-[11px] text-slate-400">Unrecoverable</span>
                      )}
                    </TD>
                    <TD>
                      {state ? (
                        <select
                          value={state.category}
                          onChange={(event) =>
                            updateRow(row.rowNumber, { category: event.target.value as PartCategory })
                          }
                          className="input-base px-1.5 py-1 text-[11px]"
                          aria-label={`Category for row ${row.rowNumber}`}
                        >
                          {categoryOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>
                      {state ? (
                        <input
                          type="text"
                          value={state.manufacturer}
                          onChange={(event) => updateRow(row.rowNumber, { manufacturer: event.target.value })}
                          className="input-base px-2 py-1 text-[11px]"
                          aria-label={`Manufacturer for row ${row.rowNumber}`}
                        />
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>
                      {state ? (
                        <input
                          type="number"
                          min={0}
                          value={state.quantity}
                          onChange={(event) => updateRow(row.rowNumber, { quantity: event.target.value })}
                          className={cn(
                            'input-base px-2 py-1 text-right font-mono text-[11px]',
                            state.quantity.trim().length === 0 && 'border-amber-300 bg-amber-50',
                          )}
                          aria-label={`Quantity for row ${row.rowNumber}`}
                        />
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>
                      {state ? (
                        <input
                          type="number"
                          min={0}
                          value={state.unitPrice}
                          onChange={(event) => updateRow(row.rowNumber, { unitPrice: event.target.value })}
                          className="input-base px-2 py-1 text-right font-mono text-[11px]"
                          aria-label={`Unit price for row ${row.rowNumber}`}
                        />
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>
                      {issues.length > 0 ? (
                        <ul className="space-y-1">
                          {issues.map((issue) => (
                            <li
                              key={`${row.rowNumber}-${issue.reasonCode}`}
                              className={cn(
                                'text-[10px] leading-snug',
                                issue.severity === 'error' ? 'text-critical' : 'text-amber-deep',
                              )}
                              title={issue.reasonCode}
                            >
                              {issue.message}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-[10px] text-slate-400">No issues</span>
                      )}
                      {row.duplicateOfRowNumbers.length > 0 ? (
                        <p className="mt-1 text-[10px] text-slate-500">
                          Duplicate of row {row.duplicateOfRowNumbers.join(', ')}
                        </p>
                      ) : null}
                    </TD>
                  </tr>
                )
              })}
            </TBody>
          </Table>

          <div className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-[11px] text-slate-500">
              {importableCount} row(s) will be imported. Rows with an empty part number or quantity
              are skipped. Confirming again after completion is a no-op (idempotent).
            </p>
            <div className="flex items-center gap-2 sm:ml-auto">
              <Button
                size="sm"
                variant="ghost"
                icon={<RotateCcw className="size-3.5" aria-hidden="true" />}
                onClick={() => {
                  setPreview(null)
                  setRows({})
                }}
              >
                Discard
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={confirm}
                disabled={confirming || importableCount === 0}
                icon={
                  confirming ? (
                    <RefreshCw className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="size-3.5" aria-hidden="true" />
                  )
                }
              >
                {confirming ? 'Importing…' : `Confirm import (${importableCount})`}
              </Button>
            </div>
          </div>

          {confirmError ? (
            <div className="px-4 pb-3">
              <Notice tone="critical" title="The import was not confirmed">
                {confirmError}
              </Notice>
            </div>
          ) : null}
        </Panel>
      ) : null}

      {result ? (
        <Panel eyebrow="Import completed" title={result.filename} noPadding>
          <div className="border-b border-slate-100 bg-teal-50/60 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-teal-deep">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {formatNumber(result.successfulRows)} row(s) written · {formatNumber(result.rejectedRows)} rejected
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] text-slate-500">
              Import reference <span className="font-mono">{result.id.slice(0, 8)}</span> ·{' '}
              {formatDateTime(result.createdAt)} · status {result.status}
            </p>
            {result.errorDetails.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {result.errorDetails.map((detail, index) => (
                  <li key={index} className="text-[10px] text-slate-500">
                    Row {detail.row}: {detail.reason}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
              <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              Confirming the same import again writes nothing — duplicates are prevented on the
              server. Unit prices are estimates in INR ({formatINR(0)} shown as 0 until edited).
            </p>
          </div>
        </Panel>
      ) : null}
    </div>
  )
}
