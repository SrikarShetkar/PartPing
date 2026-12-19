import { useRef, useState, type DragEvent } from 'react'
import { FileSpreadsheet, TriangleAlert, UploadCloud } from 'lucide-react'
import { cn } from '../../utils/cn'

interface ImportDropzoneProps {
  onFile: (file: File) => void
  disabled?: boolean
  uploading?: boolean
}

const ACCEPTED = ['.csv', '.xlsx', '.xls']

/** CSV / XLSX picker — the file is sent to the import preview API. */
export function ImportDropzone({ onFile, disabled, uploading }: ImportDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const accept = (file: File | undefined) => {
    if (!file) return
    const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`
    if (!ACCEPTED.includes(extension)) {
      setError('Unsupported file type. Upload a CSV or Excel export (.csv, .xlsx, .xls).')
      return
    }
    setError(null)
    onFile(file)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    accept(event.dataTransfer.files?.[0])
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload inventory file"
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'focus-ring flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-8 text-center transition-colors',
          dragging
            ? 'border-teal-brand bg-teal-50'
            : 'border-slate-300 bg-slate-50/60 hover:border-teal-brand/60 hover:bg-teal-50/30',
          disabled && 'cursor-not-allowed opacity-60 hover:border-slate-300',
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-md bg-white text-teal-brand shadow-card">
          <UploadCloud className="size-5" aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-semibold text-navy-900">
          Drop a CSV or Excel export, or <span className="text-teal-deep underline">browse files</span>
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          Inventory registers and store counts. Limits: 2 MB, 500 rows per file.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="sr-only"
          disabled={disabled}
          onChange={(event) => accept(event.target.files?.[0])}
        />
      </div>

      {error ? (
        <p className="mt-2 text-xs font-medium text-critical" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
        <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        Nothing is written until you review the preview and confirm the import. Do not upload real
        customer data.
      </div>

      {uploading ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-teal-deep">
          <FileSpreadsheet className="size-3.5" aria-hidden="true" />
          Parsing and normalizing the file…
        </p>
      ) : null}
    </div>
  )
}
