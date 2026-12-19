/** API data-transfer objects. Property names are camelCase on the wire. */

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

export interface OrganizationDto {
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

export interface PartDto {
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

export interface InventoryDto {
  id: string
  organizationId: string
  organizationName: string
  part: PartDto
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

export interface EmergencyRequestDto {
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

export interface SupplierOfferDto {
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

export interface ReservationDto {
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
}

export interface ActivityDto {
  id: string
  organizationId: string
  organizationName: string
  entityType: string
  entityId: string
  action: string
  metadata: Record<string, unknown>
  createdAt: string
}

export interface DashboardSummaryDto {
  openRequests: number
  criticalOpenRequests: number
  inventoryRecords: number
  inStockRecords: number
  unitsAvailable: number
  activeReservations: number
  pendingOffers: number
  requestsPerDay: Array<{ day: string; count: number }>
}
