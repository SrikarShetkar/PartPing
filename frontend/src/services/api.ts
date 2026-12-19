import { z } from 'zod'
import type {
  ActivityEvent,
  CompatibilityStatus,
  DashboardSummary,
  EmergencyRequest,
  ExtractionPayload,
  HealthResponse,
  ImportConfirmResult,
  ImportConfirmRow,
  ImportPreview,
  ImportRecord,
  InventoryItem,
  MatchReport,
  OfferStatus,
  Organization,
  OrganizationType,
  Paginated,
  Part,
  PartCategory,
  RequestStatus,
  RequestUrgency,
  Reservation,
  ReservationStatus,
  StockCondition,
  StockStatus,
  SupplierOffer,
  InventorySource,
} from '../types/api'

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().optional(),
})

export const env = envSchema.parse(import.meta.env)

/**
 * Central typed API client. The base URL is configurable through
 * VITE_API_BASE_URL ("/api" by default, which the Vite dev server proxies to
 * the Express backend).
 */
const baseUrl = (env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: unknown

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: options.signal,
    })
  } catch {
    throw new ApiError(
      0,
      'Could not reach the PartPing backend. Check that the API server is running.',
      'NETWORK_ERROR',
    )
  }

  const text = await response.text()
  let payload: unknown = null
  if (text.length > 0) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { message?: string; code?: string; details?: unknown } } | null)?.error
    throw new ApiError(
      response.status,
      error?.message ?? `Request failed with status ${response.status}`,
      error?.code,
      error?.details,
    )
  }

  return payload as T
}

/** Uploads a form (files + fields). The browser sets the multipart boundary. */
async function postForm<T>(path: string, form: FormData): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: form,
    })
  } catch {
    throw new ApiError(
      0,
      'Could not reach the PartPing backend. Check that the API server is running.',
      'NETWORK_ERROR',
    )
  }

  const text = await response.text()
  let payload: unknown = null
  if (text.length > 0) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }
  if (!response.ok) {
    const error = (payload as { error?: { message?: string; code?: string; details?: unknown } } | null)?.error
    throw new ApiError(
      response.status,
      error?.message ?? `Upload failed with status ${response.status}`,
      error?.code,
      error?.details,
    )
  }
  return payload as T
}

export function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const encoded = search.toString()
  return encoded.length > 0 ? `?${encoded}` : ''
}

// ---------------------------------------------------------------------------
// Organizations
// ---------------------------------------------------------------------------
export interface OrganizationListParams {
  page?: number
  pageSize?: number
  search?: string
  organizationType?: OrganizationType
  industrialArea?: string
  verificationStatus?: 'unverified' | 'verified'
}

export const organizationsApi = {
  list: (params: OrganizationListParams = {}) =>
    request<Paginated<Organization>>(
      `/organizations${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
        organizationType: params.organizationType,
        industrialArea: params.industrialArea,
        verificationStatus: params.verificationStatus,
      })}`,
    ),
  get: (id: string) => request<Organization>(`/organizations/${id}`),
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------
export interface PartListParams {
  page?: number
  pageSize?: number
  search?: string
  category?: PartCategory
  manufacturer?: string
}

export const partsApi = {
  list: (params: PartListParams = {}) =>
    request<Paginated<Part>>(
      `/parts${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
        category: params.category,
        manufacturer: params.manufacturer,
      })}`,
    ),
  get: (id: string) => request<Part>(`/parts/${id}`),
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------
export interface InventoryListParams {
  page?: number
  pageSize?: number
  search?: string
  organizationId?: string
  category?: PartCategory
  stockStatus?: StockStatus
  condition?: StockCondition
}

export interface InventoryCreateInput {
  organizationId: string
  partId: string
  quantityAvailable: number
  unitPrice: number
  currency?: string
  condition?: StockCondition
  stockStatus?: StockStatus
  sourceType?: InventorySource
  lastVerifiedAt?: string
}

export interface InventoryUpdateInput {
  quantityAvailable?: number
  unitPrice?: number
  condition?: StockCondition
  stockStatus?: StockStatus
  lastVerifiedAt?: string
}

export const inventoryApi = {
  list: (params: InventoryListParams = {}) =>
    request<Paginated<InventoryItem>>(
      `/inventory${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
        organizationId: params.organizationId,
        category: params.category,
        stockStatus: params.stockStatus,
        condition: params.condition,
      })}`,
    ),
  get: (id: string) => request<InventoryItem>(`/inventory/${id}`),
  create: (input: InventoryCreateInput) =>
    request<InventoryItem>('/inventory', { method: 'POST', body: input }),
  update: (id: string, input: InventoryUpdateInput) =>
    request<InventoryItem>(`/inventory/${id}`, { method: 'PATCH', body: input }),
  remove: (id: string) =>
    request<{ id: string; action: 'deleted' | 'archived'; message: string }>(
      `/inventory/${id}`,
      { method: 'DELETE' },
    ),
}

// ---------------------------------------------------------------------------
// Emergency requests
// ---------------------------------------------------------------------------
export interface RequestListParams {
  page?: number
  pageSize?: number
  search?: string
  status?: RequestStatus
  urgency?: RequestUrgency
  requesterOrganizationId?: string
}

export interface RequestCreateInput {
  requesterOrganizationId: string
  rawDescription?: string
  requestedCategory?: PartCategory
  requestedPartNumber: string
  requiredSpecifications?: Record<string, string | number | null>
  quantity: number
  urgency?: RequestUrgency
  productionLossPerHour?: number
  requiredBy?: string
  deliveryAddress?: string
  latitude?: number | null
  longitude?: number | null
}

export const requestsApi = {
  list: (params: RequestListParams = {}) =>
    request<Paginated<EmergencyRequest>>(
      `/requests${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        search: params.search,
        status: params.status,
        urgency: params.urgency,
        requesterOrganizationId: params.requesterOrganizationId,
      })}`,
    ),
  get: (id: string) => request<EmergencyRequest>(`/requests/${id}`),
  create: (input: RequestCreateInput) =>
    request<EmergencyRequest>('/requests', { method: 'POST', body: input }),
  update: (id: string, input: { status?: RequestStatus }) =>
    request<EmergencyRequest>(`/requests/${id}`, { method: 'PATCH', body: input }),
  cancel: (id: string) => request<EmergencyRequest>(`/requests/${id}/cancel`, { method: 'POST' }),
  matches: (id: string, lossPerHour?: number) =>
    request<MatchReport>(`/requests/${id}/matches${toQuery({ lossPerHour })}`),
}

// ---------------------------------------------------------------------------
// AI extraction (Gemini, backend-only credentials)
// ---------------------------------------------------------------------------
export interface ExtractRequestInput {
  description: string
  image?: File | null
}

export const aiApi = {
  extractRequest: (input: ExtractRequestInput) => {
    const form = new FormData()
    form.set('description', input.description)
    if (input.image) form.set('image', input.image)
    return postForm<ExtractionPayload>('/ai/extract-request', form)
  },
}

// ---------------------------------------------------------------------------
// Inventory import pipeline
// ---------------------------------------------------------------------------
export const importApi = {
  preview: (file: File, organizationId: string) => {
    const form = new FormData()
    form.set('organizationId', organizationId)
    form.set('file', file)
    return postForm<ImportPreview>('/inventory/import/preview', form)
  },
  confirm: (input: {
    importId: string
    rows: Array<ImportConfirmRow>
  }) =>
    request<ImportConfirmResult>('/inventory/import/confirm', {
      method: 'POST',
      body: input,
    }),
  history: (organizationId?: string) =>
    request<{ data: ImportRecord[] }>(
      `/inventory/import/history${toQuery({ organizationId })}`,
    ),
}

// ---------------------------------------------------------------------------
// Offers and reservations (read endpoints)
// ---------------------------------------------------------------------------
export interface OfferListParams {
  page?: number
  pageSize?: number
  requestId?: string
  status?: OfferStatus
  compatibilityStatus?: CompatibilityStatus
  supplierOrganizationId?: string
}

export const offersApi = {
  list: (params: OfferListParams = {}) =>
    request<Paginated<SupplierOffer>>(
      `/offers${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        requestId: params.requestId,
        status: params.status,
        compatibilityStatus: params.compatibilityStatus,
        supplierOrganizationId: params.supplierOrganizationId,
      })}`,
    ),
  get: (id: string) => request<SupplierOffer>(`/offers/${id}`),
}

export interface ReservationListParams {
  page?: number
  pageSize?: number
  status?: ReservationStatus
  requesterOrganizationId?: string
  supplierOrganizationId?: string
}

export const reservationsApi = {
  list: (params: ReservationListParams = {}) =>
    request<Paginated<Reservation>>(
      `/reservations${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        status: params.status,
        requesterOrganizationId: params.requesterOrganizationId,
        supplierOrganizationId: params.supplierOrganizationId,
      })}`,
    ),
  get: (id: string) => request<Reservation>(`/reservations/${id}`),
}

// ---------------------------------------------------------------------------
// Dashboard, activity, health
// ---------------------------------------------------------------------------
export const dashboardApi = {
  summary: (organizationId?: string) =>
    request<DashboardSummary>(`/dashboard/summary${toQuery({ organizationId })}`),
}

export const activityApi = {
  list: (params: { page?: number; pageSize?: number; organizationId?: string } = {}) =>
    request<Paginated<ActivityEvent>>(
      `/activity${toQuery({
        page: params.page,
        pageSize: params.pageSize,
        organizationId: params.organizationId,
      })}`,
    ),
}

export const healthApi = {
  check: () => request<HealthResponse>('/health'),
}
