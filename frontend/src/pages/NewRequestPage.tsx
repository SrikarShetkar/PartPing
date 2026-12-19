import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Image as ImageIcon,
  Info,
  Loader2,
  Quote,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Panel } from '../components/ui/Panel'
import { Input, Select, Textarea } from '../components/ui/Field'
import { Notice } from '../components/ui/Notice'
import { Badge } from '../components/ui/Badge'
import { ErrorState } from '../components/ui/ErrorState'
import { LoadingBlock } from '../components/ui/Skeleton'
import { aiApi, requestsApi, ApiError } from '../services/api'
import { useOrganizations } from '../features/organizations/OrganizationContext'
import { urgencyMeta, shortRef } from '../features/requests/status'
import type { EmergencyRequest, ExtractionPayload, PartCategory, RequestUrgency } from '../types/api'
import { formatINR } from '../utils/format'
import { cn } from '../utils/cn'

const categories: Array<{ value: PartCategory; label: string }> = [
  { value: 'bearing', label: 'Bearing' },
  { value: 'sensor', label: 'Inductive proximity sensor' },
  { value: 'belt', label: 'V-belt' },
  { value: 'valve', label: 'Solenoid valve' },
  { value: 'other', label: 'Other component' },
]

interface SpecField {
  key: string
  label: string
  placeholder: string
  numeric?: boolean
}

const categorySpecFields: Record<PartCategory, SpecField[]> = {
  bearing: [
    { key: 'bore_mm', label: 'Bore (mm)', placeholder: '25', numeric: true },
    { key: 'od_mm', label: 'Outside diameter (mm)', placeholder: '52', numeric: true },
    { key: 'width_mm', label: 'Width (mm)', placeholder: '15', numeric: true },
    { key: 'seal_type', label: 'Seal type', placeholder: '2RS / ZZ / open' },
    { key: 'clearance', label: 'Internal clearance', placeholder: 'CN / C3' },
  ],
  sensor: [
    { key: 'sensing_range_mm', label: 'Sensing range (mm)', placeholder: '8', numeric: true },
    { key: 'output_type', label: 'Output type', placeholder: 'PNP / NPN' },
    { key: 'no_nc', label: 'NO / NC', placeholder: 'NO / NC' },
    { key: 'operating_voltage', label: 'Supply voltage', placeholder: '12–24 V DC' },
    { key: 'thread', label: 'Thread / housing', placeholder: 'M12 / M18' },
    { key: 'connector_type', label: 'Connector', placeholder: 'M12 connector' },
  ],
  belt: [
    { key: 'belt_section', label: 'Belt section', placeholder: 'A / B / SPB' },
    { key: 'length_inches', label: 'Length (inch designation)', placeholder: '52', numeric: true },
    { key: 'length_measurement_standard', label: 'Length standard', placeholder: 'inside / outside' },
    { key: 'top_width_mm', label: 'Top width (mm)', placeholder: '13', numeric: true },
    { key: 'material', label: 'Material', placeholder: 'wrapped / raw edge' },
  ],
  valve: [
    { key: 'orifice', label: 'Port size', placeholder: '1/4 inch' },
    { key: 'thread_standard', label: 'Thread standard', placeholder: 'BSP / NPT' },
    { key: 'operating_voltage', label: 'Coil voltage', placeholder: '230 V AC' },
    { key: 'valve_function', label: 'Configuration', placeholder: 'NC / NO' },
    { key: 'pressure_range', label: 'Pressure range', placeholder: '0.5–8 bar' },
    { key: 'fluid_compatibility', label: 'Fluid', placeholder: 'air / water / oil' },
  ],
  other: [],
}

const urgencyOptions: Array<{ value: RequestUrgency; label: string; description: string }> = [
  { value: 'critical', label: 'Critical', description: 'Line stopped, no substitute' },
  { value: 'high', label: 'High', description: 'Degrading, failure imminent' },
  { value: 'normal', label: 'Standard', description: 'Planned replacement' },
]

const EXAMPLE_DESCRIPTION =
  'Urgently need 2 SKF 6205-2RS bearings with 25 mm bore for a stopped conveyor. Factory is in Hingna MIDC. Production loss is approximately Rs. 30,000 per hour. Required within 2 hours.'

interface FormState {
  requesterOrganizationId: string
  requestedCategory: PartCategory
  requestedPartNumber: string
  manufacturer: string
  quantity: string
  urgency: RequestUrgency
  productionLossPerHour: string
  requiredBy: string
  deliveryAddress: string
  rawDescription: string
  specs: Record<string, string>
}

const initialForm = (organizationId: string): FormState => ({
  requesterOrganizationId: organizationId,
  requestedCategory: 'bearing',
  requestedPartNumber: '',
  manufacturer: '',
  quantity: '',
  urgency: 'critical',
  productionLossPerHour: '',
  requiredBy: '',
  deliveryAddress: '',
  rawDescription: '',
  specs: {},
})

function toLocalDateTime(hours: number): string {
  const target = new Date(Date.now() + hours * 3_600_000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`
}

export function NewRequestPage() {
  const { organizations, loading, error, reload, selectedOrganizationId } = useOrganizations()
  const [values, setValues] = useState<FormState>(() => initialForm(selectedOrganizationId ?? ''))
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [created, setCreated] = useState<EmergencyRequest | null>(null)

  // --- AI extraction state -------------------------------------------------
  const [aiDescription, setAiDescription] = useState(EXAMPLE_DESCRIPTION)
  const [aiImage, setAiImage] = useState<File | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiErrorCode, setAiErrorCode] = useState<string | null>(null)
  const [extraction, setExtraction] = useState<ExtractionPayload | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const activeSpecFields = categorySpecFields[values.requestedCategory]
  const filledSpecCount = activeSpecFields.filter(
    (field) => (values.specs[field.key] ?? '').trim().length > 0,
  ).length

  const warnings: string[] = []
  if (values.requestedPartNumber.trim().length === 0) {
    warnings.push('Requested part number is required.')
  }
  if (activeSpecFields.length > 0 && filledSpecCount === 0) {
    warnings.push(
      `No ${values.requestedCategory} specifications entered — matching relies on them to separate compatible variants.`,
    )
  }
  if (values.quantity.trim().length === 0 || Number(values.quantity) < 1) {
    warnings.push('Quantity must be a whole number of at least 1.')
  }
  if (values.productionLossPerHour.trim().length === 0 || Number(values.productionLossPerHour) <= 0) {
    warnings.push('Production loss per hour is required to rank suppliers by downtime cost.')
  }

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: '' }))
  }

  const updateSpec = (key: string, value: string) => {
    setValues((current) => ({ ...current, specs: { ...current.specs, [key]: value } }))
  }

  // --- Analyze Requirement (Gemini via backend) -----------------------------
  const analyze = async () => {
    setAnalyzing(true)
    setAiError(null)
    setAiErrorCode(null)
    try {
      const payload = await aiApi.extractRequest({
        description: aiDescription,
        image: aiImage,
      })
      setExtraction(payload)
    } catch (err) {
      setExtraction(null)
      setAiErrorCode(err instanceof ApiError ? (err.code ?? null) : null)
      setAiError(
        err instanceof ApiError
          ? err.message
          : 'Extraction failed unexpectedly. Enter the specification manually below.',
      )
    } finally {
      setAnalyzing(false)
    }
  }

  const applyExtraction = () => {
    if (!extraction) return
    const data = extraction.extraction
    setValues((current) => ({
      ...current,
      requesterOrganizationId: current.requesterOrganizationId || (selectedOrganizationId ?? ''),
      requestedCategory: data.category ?? current.requestedCategory,
      requestedPartNumber: data.partNumber ?? current.requestedPartNumber,
      manufacturer: data.manufacturer ?? current.manufacturer,
      quantity: data.quantity !== null ? String(data.quantity) : current.quantity,
      urgency: data.urgency ?? current.urgency,
      productionLossPerHour:
        data.productionLossPerHour !== null
          ? String(data.productionLossPerHour)
          : current.productionLossPerHour,
      requiredBy:
        data.requiredDeliveryHours !== null && current.requiredBy.length === 0
          ? toLocalDateTime(data.requiredDeliveryHours)
          : current.requiredBy,
      deliveryAddress:
        current.deliveryAddress.length === 0 ? (data.factoryLocation ?? '') : current.deliveryAddress,
      rawDescription: aiDescription,
      specs: {
        ...Object.fromEntries(
          Object.entries(data.specifications).map(([key, value]) => [key, value === null ? '' : String(value)]),
        ),
        ...current.specs,
      },
    }))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})

    const nextErrors: Record<string, string> = {}
    if (values.requestedPartNumber.trim().length === 0) {
      nextErrors.requestedPartNumber = 'Enter the part number or catalogue reference.'
    }
    if (!values.requesterOrganizationId) {
      nextErrors.requesterOrganizationId = 'Select the requesting organization.'
    }
    if (!/^\d+$/.test(values.quantity) || Number(values.quantity) < 1) {
      nextErrors.quantity = 'Enter a whole number of at least 1.'
    }
    if (values.productionLossPerHour.trim().length === 0 || Number(values.productionLossPerHour) < 0) {
      nextErrors.productionLossPerHour = 'Enter the production loss per hour (0 or more).'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    const specifications: Record<string, string | number | null> = {}
    for (const field of activeSpecFields) {
      const raw = (values.specs[field.key] ?? '').trim()
      if (raw.length === 0) continue
      specifications[field.key] = field.numeric && !Number.isNaN(Number(raw)) ? Number(raw) : raw
    }
    if (values.manufacturer.trim().length > 0) {
      specifications.manufacturer = values.manufacturer.trim()
    }

    setSubmitting(true)
    try {
      const request = await requestsApi.create({
        requesterOrganizationId: values.requesterOrganizationId,
        requestedCategory: values.requestedCategory,
        requestedPartNumber: values.requestedPartNumber.trim(),
        requiredSpecifications: specifications,
        quantity: Number(values.quantity),
        urgency: values.urgency,
        productionLossPerHour: Number(values.productionLossPerHour || 0),
        requiredBy:
          values.requiredBy.length > 0 ? new Date(values.requiredBy).toISOString() : undefined,
        deliveryAddress: values.deliveryAddress.trim() || undefined,
        rawDescription: values.rawDescription.trim() || aiDescription.trim() || undefined,
      })
      setCreated(request)
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        const mapped: Record<string, string> = {}
        for (const detail of err.details as Array<{ path: string; message: string }>) {
          mapped[detail.path] = detail.message
        }
        setFieldErrors(mapped)
      }
      setFormError(
        err instanceof ApiError ? err.message : 'Could not submit the request. Check the API server.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setValues(initialForm(selectedOrganizationId ?? ''))
    setCreated(null)
    setFormError(null)
    setFieldErrors({})
    setExtraction(null)
    setAiError(null)
  }

  const evidenceByField = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of extraction?.extraction.evidence ?? []) {
      if (!map.has(entry.field)) map.set(entry.field, entry.quote)
    }
    return map
  }, [extraction])

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Downtime intake"
        title="New Emergency Request"
        description="Describe the failure in plain language and let Gemini extract a structured specification — then review every field before anything is saved. Manual entry always remains available."
        actions={
          <Link to="/requests">
            <Button variant="ghost" icon={<ArrowLeft className="size-4" aria-hidden="true" />}>
              Back to requests
            </Button>
          </Link>
        }
      />

      {created ? (
        <Panel eyebrow="Saved to the PartPing database" title="Emergency request created" noPadding>
          <div className="border-b border-slate-100 bg-teal-50/60 px-4 py-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-brand" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-teal-deep">
                  Request {shortRef(created.id)} was created successfully
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-teal-deep/80">
                  The record is stored in the database. Open Smart Matches to find nearby suppliers
                  and rank them by downtime-adjusted cost.
                </p>
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2">
            {[
              ['Reference', shortRef(created.id)],
              ['Requesting organization', created.requesterName],
              ['Part number', created.requestedPartNumber ?? '—'],
              ['Category', created.requestedCategory ?? '—'],
              ['Quantity', String(created.quantity)],
              ['Urgency', urgencyMeta[created.urgency].label],
              ['Production loss / hour', formatINR(created.productionLossPerHour)],
              ['Specifications', Object.keys(created.requiredSpecifications).join(', ') || 'None'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-2"
              >
                <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
                <dd className="text-right text-xs font-semibold text-navy-900">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row">
            <Button variant="secondary" onClick={reset} icon={<ArrowLeft className="size-3.5" aria-hidden="true" />}>
              Create another request
            </Button>
            <Link to={`/matches?request=${created.id}`} className="sm:ml-auto">
              <Button variant="primary">Find matches</Button>
            </Link>
          </div>
        </Panel>
      ) : (
        <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <Panel
              eyebrow="Step 1 · Gemini extraction"
              title="Analyze requirement"
              action={<Badge tone="outline">Backend-only credentials</Badge>}
            >
              <Textarea
                label="Describe the failure in plain language"
                placeholder={EXAMPLE_DESCRIPTION}
                value={aiDescription}
                onChange={(event) => setAiDescription(event.target.value)}
                hint="The description and any photo are treated as untrusted data. Nothing is saved until you create the request."
                rows={4}
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/heic"
                  className="sr-only"
                  onChange={(event) => setAiImage(event.target.files?.[0] ?? null)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => imageInputRef.current?.click()}
                  icon={<ImageIcon className="size-3.5" aria-hidden="true" />}
                >
                  {aiImage ? 'Change photo' : 'Add label photo (optional)'}
                </Button>
                {aiImage ? (
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-deep">
                    {aiImage.name}
                    <button
                      type="button"
                      onClick={() => setAiImage(null)}
                      aria-label={`Remove ${aiImage.name}`}
                      className="focus-ring rounded-sm hover:bg-teal-100"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
                <Button
                  size="sm"
                  variant="primary"
                  onClick={analyze}
                  disabled={analyzing || aiDescription.trim().length < 10}
                  icon={
                    analyzing ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="size-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {analyzing ? 'Analyzing…' : 'Analyze requirement'}
                </Button>
              </div>

              {aiError ? (
                <Notice
                  tone={aiErrorCode === 'AI_NOT_CONFIGURED' ? 'info' : 'critical'}
                  title="AI extraction unavailable — manual entry below"
                  className="mt-3"
                >
                  {aiError}
                  {aiErrorCode === 'AI_NOT_CONFIGURED' ? (
                    <>
                      {' '}
                      Set <span className="font-mono">GEMINI_API_KEY</span> (and{' '}
                      <span className="font-mono">GEMINI_MODEL</span>) in the backend environment to
                      enable it. Every field can still be entered by hand below — nothing is guessed
                      for you.
                    </>
                  ) : null}
                </Notice>
              ) : null}

              {extraction ? (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500">
                      Extracted by <span className="font-mono">{extraction.model}</span> ·{' '}
                      {new Date(extraction.extractedAt).toLocaleTimeString()} · review before applying
                    </p>
                    <Button size="sm" variant="primary" onClick={applyExtraction}>
                      Apply to form for review
                    </Button>
                  </div>

                  {extraction.extraction.missingFields.length > 0 ? (
                    <Notice tone="warning" title="Missing information">
                      The description does not state: {extraction.extraction.missingFields.join(', ')}.
                      Fill them in the form below — nothing is invented.
                    </Notice>
                  ) : null}

                  {extraction.extraction.ambiguousFields.length > 0 ? (
                    <Notice tone="info" title="Ambiguous values — verify">
                      {extraction.extraction.ambiguousFields.join('; ')}
                    </Notice>
                  ) : null}

                  <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-sm border border-slate-200 bg-slate-100 sm:grid-cols-2">
                    {(
                      [
                        ['Category', extraction.extraction.category],
                        ['Part number', extraction.extraction.partNumber],
                        ['Manufacturer', extraction.extraction.manufacturer],
                        ['Quantity', extraction.extraction.quantity],
                        ['Urgency', extraction.extraction.urgency],
                        ['Loss / hour', extraction.extraction.productionLossPerHour],
                        ['Required within (h)', extraction.extraction.requiredDeliveryHours],
                        ['Factory location', extraction.extraction.factoryLocation],
                      ] as Array<[string, string | number | null]>
                    ).map(([label, value]) => (
                      <div key={label} className="bg-white px-3 py-2">
                        <dt className="text-[10px] font-medium text-slate-500">{label}</dt>
                        <dd className="font-mono text-[11px] font-semibold text-navy-900">
                          {value === null || value === undefined ? (
                            <span className="font-sans font-normal text-slate-400">Not stated</span>
                          ) : (
                            String(value)
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {Object.keys(extraction.extraction.specifications).length > 0 ? (
                    <div>
                      <p className="eyebrow mb-1.5">Extracted specifications</p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(extraction.extraction.specifications).map(([key, value]) => (
                          <span
                            key={key}
                            className={cn(
                              'rounded-sm border px-2 py-1 font-mono text-[10px]',
                              value === null
                                ? 'border-slate-200 bg-slate-50 text-slate-400'
                                : 'border-teal-200 bg-teal-50 text-teal-deep',
                            )}
                          >
                            {key}: {value === null ? 'unknown' : String(value)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {extraction.extraction.evidence.length > 0 ? (
                    <div>
                      <p className="eyebrow mb-1.5">Extraction evidence</p>
                      <ul className="space-y-1">
                        {extraction.extraction.evidence.map((entry) => (
                          <li
                            key={`${entry.field}-${entry.quote}`}
                            className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-600"
                          >
                            <Quote className="mt-0.5 size-3 shrink-0 text-slate-300" aria-hidden="true" />
                            <span>
                              <span className="font-semibold text-navy-800">{entry.field}</span> — “
                              {entry.quote}” <span className="text-slate-400">({entry.source})</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {extraction.notes.length > 0 ? (
                    <p className="text-[10px] leading-relaxed text-amber-deep">
                      {extraction.notes.join(' ')}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
                  <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  Gemini extracts and normalizes what is explicitly stated; null is returned for
                  anything unknown. The model never decides engineering compatibility.
                </p>
              )}
            </Panel>

            <Panel eyebrow="Step 2 · Structured specification" title="What is needed">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Requesting organization"
                  value={values.requesterOrganizationId}
                  onChange={(event) => update('requesterOrganizationId', event.target.value)}
                  error={fieldErrors.requesterOrganizationId}
                  hint="Demonstration selection — any organization can be chosen here."
                  required
                >
                  <option value="">Select an organization</option>
                  {organizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Category"
                  value={values.requestedCategory}
                  onChange={(event) =>
                    update('requestedCategory', event.target.value as PartCategory)
                  }
                >
                  {categories.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Part number / catalogue reference"
                  placeholder="e.g. 6205-2RS"
                  value={values.requestedPartNumber}
                  onChange={(event) => update('requestedPartNumber', event.target.value)}
                  error={fieldErrors.requestedPartNumber}
                  hint="Variants matter: 6205-2RS and 6205-ZZ are different parts."
                  required
                />
                <Input
                  label="Manufacturer (optional)"
                  placeholder="e.g. SKF"
                  value={values.manufacturer}
                  onChange={(event) => update('manufacturer', event.target.value)}
                  hint="When set, other brands are shown as alternatives, never exact matches."
                  optional
                />
                <Input
                  label="Quantity required"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  placeholder="e.g. 2"
                  value={values.quantity}
                  onChange={(event) => update('quantity', event.target.value)}
                  error={fieldErrors.quantity}
                  required
                />
                <Input
                  label="Production loss per hour"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="e.g. 30000"
                  value={values.productionLossPerHour}
                  onChange={(event) => update('productionLossPerHour', event.target.value)}
                  error={fieldErrors.productionLossPerHour}
                  hint="Used to rank suppliers by total downtime-adjusted cost."
                  required
                />
                <Input
                  label="Required by (optional)"
                  type="datetime-local"
                  value={values.requiredBy}
                  onChange={(event) => update('requiredBy', event.target.value)}
                  optional
                />
                <Input
                  label="Delivery address (optional)"
                  placeholder="Stores gate, plant address"
                  value={values.deliveryAddress}
                  onChange={(event) => update('deliveryAddress', event.target.value)}
                  optional
                />
              </div>

              {activeSpecFields.length > 0 ? (
                <fieldset className="mt-4">
                  <legend className="label-base">
                    {categories.find((c) => c.value === values.requestedCategory)?.label}{' '}
                    specifications
                  </legend>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {activeSpecFields.map((field) => {
                      const evidence = evidenceByField.get(field.key)
                      return (
                        <Input
                          key={field.key}
                          label={field.label}
                          placeholder={field.placeholder}
                          type={field.numeric ? 'number' : 'text'}
                          inputMode={field.numeric ? 'decimal' : undefined}
                          value={values.specs[field.key] ?? ''}
                          onChange={(event) => updateSpec(field.key, event.target.value)}
                          hint={evidence ? `Extracted: “${evidence}”` : undefined}
                          optional
                        />
                      )
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {filledSpecCount} of {activeSpecFields.length} fields entered. Missing fields are
                    stored as-is; matching treats them as unverified and classifies candidates as
                    insufficient information where needed.
                  </p>
                </fieldset>
              ) : null}

              <fieldset className="mt-4">
                <legend className="label-base">Urgency level</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {urgencyOptions.map((option) => {
                    const active = values.urgency === option.value
                    return (
                      <label
                        key={option.value}
                        className={cn(
                          'focus-ring flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2.5 transition-colors',
                          active
                            ? 'border-navy-900 bg-navy-900 text-white'
                            : 'border-slate-200 bg-white hover:border-slate-300',
                        )}
                      >
                        <input
                          type="radio"
                          name="urgency"
                          value={option.value}
                          checked={active}
                          onChange={() => update('urgency', option.value)}
                          className="sr-only"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">{option.label}</span>
                          <span
                            className={cn(
                              'mt-0.5 block text-[11px] leading-snug',
                              active ? 'text-slate-300' : 'text-slate-500',
                            )}
                          >
                            {option.description}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel eyebrow="Review" title="Missing information warnings">
              {warnings.length === 0 ? (
                <Notice tone="success" title="All required information is present">
                  The request can be submitted. Compatibility beyond exact part numbers is still
                  verified by the deterministic engine and labelled alternatives.
                </Notice>
              ) : (
                <ul className="space-y-2">
                  {warnings.map((warning) => (
                    <li
                      key={warning}
                      className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2"
                    >
                      <AlertTriangle
                        className="mt-0.5 size-3.5 shrink-0 text-amber-brand"
                        aria-hidden="true"
                      />
                      <p className="text-[11px] leading-relaxed text-amber-deep">{warning}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel noPadding bodyClassName="p-4">
              {loading ? (
                <LoadingBlock label="Loading organizations" />
              ) : error ? (
                <ErrorState message={error} onRetry={reload} />
              ) : (
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Open requests appear on the{' '}
                  <Link to="/requests" className="font-medium text-teal-deep hover:underline">
                    Emergency Requests
                  </Link>{' '}
                  page. After creation, open Smart Matches to rank nearby suppliers by
                  downtime-adjusted cost.
                </p>
              )}
            </Panel>

            <div className="panel p-3">
              {formError ? (
                <Notice tone="critical" title="The request was not created" className="mb-3">
                  {formError}
                </Notice>
              ) : null}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                disabled={submitting}
                icon={<Send className="size-4" aria-hidden="true" />}
              >
                {submitting ? 'Submitting…' : 'Create emergency request'}
              </Button>
              <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-400">
                Success is shown only after the database confirms the record.
              </p>
            </div>
          </div>
        </form>
      )}

      <div className="flex items-start gap-2 text-[11px] text-slate-500">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-amber-brand" aria-hidden="true" />
        <p>
          Gemini only extracts and normalizes explicit information. Engineering compatibility is
          decided by the deterministic matching engine, and alternatives always require human
          approval.
        </p>
      </div>
      <div className="flex items-start gap-2 text-[11px] text-slate-500">
        <ClipboardList className="mt-0.5 size-3.5 shrink-0 text-teal-brand" aria-hidden="true" />
        <p>
          The request is created only when you submit this form — extraction alone never writes to
          the database.
        </p>
      </div>
    </div>
  )
}
