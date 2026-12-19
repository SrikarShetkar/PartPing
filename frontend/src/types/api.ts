/** Wire types for the PartPing API. Mirrors backend/src/types/dto.ts. */

export type OrganizationType = 'factory' | 'dealer' | 'repair_shop'
export type VerificationStatus = 'unverified' | 'verified'
export type PartCategory = 'bearing' | 'sensor' | 'belt' | 'valve' | 'other'
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'archived'
export type StockCondition = 'new' | 'refurbished' | 'used'
export type InventorySource = 'manual' | 'csv' | 'excel' | 'paper'
export type RequestUrgency = 'normal' | 'high' | 'critical'
export type RequestStatus = 'open' | 'matched' | 'reserved' | 'fulfilled' | 'cancelled'
export type CompatibilityStatus =
  | 'exact'
  | 'potential_alternative'
  | 'incompatible'
  | 'insufficient_information'
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn'
export type ReservationStatus =
  | 'pending_confirmation'
  | 'active'
  | 'confirmed'
  | 'cancelled'
  | 'expired'

export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface Paginated<T> {
  data: T[]
  pagination: Pagination
}

export interface Organization {
  id: string
  name: string
  organizationType: OrganizationType
  industrialArea: string
  address: string
  latitude: number | null
  longitude: number | null
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  verificationStatus: VerificationStatus
  createdAt: string
  updatedAt: string
}

export interface Part {
  id: string
  category: PartCategory
  manufacturer: string
  partNumber: string
  normalizedPartNumber: string
  partName: string
  description: string | null
  specifications: Record<string, string | number | null>
  unitOfMeasure: string
  createdAt: string
  updatedAt: string
}

export interface InventoryItem {
  id: string
  organizationId: string
  organizationName: string
  part: Part
  quantityAvailable: number
  quantityReserved: number
  quantityFree: number
  unitPrice: number
  currency: string
  condition: StockCondition
  stockStatus: StockStatus
  sourceType: InventorySource
  lastVerifiedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EmergencyRequest {
  id: string
  requesterOrganizationId: string
  requesterName: string
  rawDescription: string | null
  requestedCategory: PartCategory | null
  requestedPartNumber: string | null
  requiredSpecifications: Record<string, string | number | null>
  quantity: number
  urgency: RequestUrgency
  productionLossPerHour: number
  requiredBy: string | null
  deliveryAddress: string | null
  latitude: number | null
  longitude: number | null
  status: RequestStatus
  createdAt: string
  updatedAt: string
}

export interface SupplierOffer {
  id: string
  requestId: string
  inventoryId: string
  supplierOrganizationId: string
  supplierName: string
  supplierLatitude: number | null
  supplierLongitude: number | null
  offeredQuantity: number
  unitPrice: number
  estimatedDeliveryMinutes: number
  deliveryCost: number
  compatibilityStatus: CompatibilityStatus
  compatibilityExplanation: string | null
  status: OfferStatus
  expiresAt: string | null
  createdAt: string
}

export interface Reservation {
  id: string
  requestId: string
  inventoryId: string
  supplierOfferId: string | null
  requesterOrganizationId: string
  requesterName: string
  supplierOrganizationId: string
  supplierName: string
  reservedQuantity: number
  unitPrice: number
  status: ReservationStatus
  expiresAt: string
  confirmedAt: string | null
  createdAt: string
  partNumber: string | null
  partName: string | null
}

export interface ActivityEvent {
  id: string
  organizationId: string
  organizationName: string
  entityType: string
  entityId: string
  action: string
  metadata: Record<string, unknown>
  createdAt: string
}

export interface DashboardSummary {
  openRequests: number
  criticalOpenRequests: number
  inventoryRecords: number
  inStockRecords: number
  unitsAvailable: number
  activeReservations: number
  pendingOffers: number
  requestsPerDay: Array<{ day: string; count: number }>
}

export interface HealthCheck {
  status: string
  detail: string
}

export interface HealthResponse {
  status: string
  service: string
  version: string
  environment: string
  timestamp: string
  uptimeSeconds: number
  checks: {
    api: HealthCheck
    database: HealthCheck
    aiExtraction: HealthCheck
  }
}

// ---------------------------------------------------------------------------
// Phase 3: AI extraction
// ---------------------------------------------------------------------------

export interface ExtractionEvidence {
  field: string
  quote: string
  source: 'description' | 'image'
}

export interface ExtractedRequest {
  category: PartCategory | null
  partName: string | null
  manufacturer: string | null
  partNumber: string | null
  normalizedPartNumber: string | null
  quantity: number | null
  urgency: RequestUrgency | null
  productionLossPerHour: number | null
  requiredDeliveryHours: number | null
  factoryLocation: string | null
  specifications: Record<string, string | number | null>
  missingFields: string[]
  ambiguousFields: string[]
  evidence: ExtractionEvidence[]
}

export interface ExtractionPayload {
  source: 'gemini'
  model: string
  extractedAt: string
  extraction: ExtractedRequest
  notes: string[]
}

// ---------------------------------------------------------------------------
// Phase 3: inventory import
// ---------------------------------------------------------------------------

export interface ImportIssue {
  severity: 'error' | 'warning'
  field: string
  reasonCode: string
  message: string
}

export interface NormalizedImportRow {
  rowNumber: number
  status: 'ok' | 'needs_review' | 'rejected'
  original: Record<string, string>
  normalized: {
    category: PartCategory | null
    manufacturer: string | null
    partNumber: string | null
    partName: string
    specifications: Record<string, string | number | null>
    quantity: number | null
    unitPrice: number | null
  } | null
  issues: ImportIssue[]
  duplicateOfRowNumbers: number[]
  existingCatalogPartId: string | null
  existingInventoryId: string | null
}

export interface ImportColumnMapping {
  description: string | null
  quantity: string | null
  rate: string | null
  partNumber: string | null
  manufacturer: string | null
  category: string | null
  unmapped: string[]
  notes: string[]
  aiAssisted: boolean
}

export interface ImportPreview {
  importId: string
  organizationId: string
  filename: string
  sourceType: 'csv' | 'excel'
  mapping: ImportColumnMapping
  rows: NormalizedImportRow[]
  counts: { total: number; ok: number; needsReview: number; rejected: number }
  aiAssisted: string[]
  notes: string[]
}

export interface ImportConfirmRow {
  rowNumber: number
  action: 'import' | 'skip'
  category: PartCategory
  manufacturer?: string | null
  partNumber?: string | null
  partName?: string | null
  specifications?: Record<string, string | number | null>
  quantity?: number | null
  unitPrice?: number | null
}

export interface ImportConfirmResult {
  import: ImportRecord
  results: Array<{
    rowNumber: number
    status: 'created' | 'updated' | 'skipped' | 'rejected'
    reason?: string
    inventoryId?: string
    partId?: string
  }>
  alreadyCompleted: boolean
}

export interface ImportRecord {
  id: string
  organizationId: string
  filename: string
  sourceType: 'csv' | 'excel' | 'manual' | 'paper'
  totalRows: number
  successfulRows: number
  rejectedRows: number
  status: 'queued' | 'processing' | 'completed' | 'failed'
  errorDetails: Array<{ row?: number; reason?: string }>
  createdAt: string
  updatedAt: string
}

// ---------------------------------------------------------------------------
// Phase 3: smart matches
// ---------------------------------------------------------------------------

export type CompatibilityClassification =
  | 'exact'
  | 'potential_alternative'
  | 'incompatible'
  | 'insufficient_information'

export interface FieldComparison {
  field: string
  label: string
  requested: string
  candidate: string
  status: 'match' | 'mismatch' | 'missing_on_candidate' | 'not_assessed'
  note?: string
}

export interface CompatibilityAssessment {
  classification: CompatibilityClassification
  reasonCodes: string[]
  explanation: string
  fieldComparisons: FieldComparison[]
  partNumberMatch: boolean
}

export interface DeliveryEstimate {
  estimatedMinutes: number
  cost: number
  source: 'supplier_offer' | 'planning_assumption'
  label: string
}

export interface EconomicBreakdown {
  procurementCost: number
  deliveryCost: number
  downtimeHours: number
  downtimeCost: number
  totalEstimatedCost: number
}

export interface MatchSupplier {
  id: string
  name: string
  organizationType: string
  industrialArea: string
  verificationStatus: string
  latitude: number | null
  longitude: number | null
}

export interface MatchPart {
  id?: string
  partNumber: string
  normalizedPartNumber?: string
  manufacturer: string | null
  partName: string
  category: PartCategory
  specifications: Record<string, string | number | null>
  unitOfMeasure?: string
}

export interface AssessedMatch {
  inventoryId: string
  supplier: MatchSupplier
  part: MatchPart
  compatibility: CompatibilityAssessment
  availableQuantity: number
  unitPrice: number
  currency: string
  condition: string
  distanceKm: number | null
  distanceApproximate: boolean
  lastVerifiedAt: string | null
  stockAgeDays: number | null
  delivery: DeliveryEstimate | null
  economics: EconomicBreakdown | null
  excludedFromRankingReason: string | null
}

export interface RankedMatch extends AssessedMatch {
  rank: number
  potentialSavings: number
  potentialDowntimeReductionHours: number
  indicators: {
    fastest: boolean
    lowestProcurementCost: boolean
    lowestTotalEconomicCost: boolean
  }
}

export interface MatchReport {
  request: {
    id: string
    requestedCategory: PartCategory | null
    requestedPartNumber: string | null
    requiredSpecifications: Record<string, string | number | null>
    quantity: number
    productionLossPerHour: number
    latitude: number | null
    longitude: number | null
    requesterOrganizationId: string
    requesterName: string
    status: string
  }
  lossPerHour: number
  ranked: RankedMatch[]
  alternatives: AssessedMatch[]
  insufficientStock: AssessedMatch[]
  noDeliveryEstimate: AssessedMatch[]
  incompatible: AssessedMatch[]
  insufficientInformation: AssessedMatch[]
  savingsBaselineTotal: number | null
  assumptions: string[]
}
