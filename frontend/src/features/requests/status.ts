import type {
  CompatibilityStatus,
  InventorySource,
  OfferStatus,
  OrganizationType,
  RequestStatus,
  RequestUrgency,
  ReservationStatus,
  StockCondition,
  StockStatus,
  VerificationStatus,
} from '../../types/api'
import type { BadgeProps } from '../../components/ui/Badge'

type BadgeTone = NonNullable<BadgeProps['tone']>

export interface StatusMeta {
  label: string
  tone: BadgeTone
  dot?: boolean
}

export const urgencyMeta: Record<RequestUrgency, StatusMeta> = {
  critical: { label: 'Critical', tone: 'red', dot: true },
  high: { label: 'High', tone: 'amber', dot: true },
  normal: { label: 'Standard', tone: 'neutral' },
}

export const requestStatusMeta: Record<RequestStatus, StatusMeta> = {
  open: { label: 'Open', tone: 'red', dot: true },
  matched: { label: 'Matching', tone: 'amber', dot: true },
  reserved: { label: 'Stock reserved', tone: 'teal', dot: true },
  fulfilled: { label: 'Fulfilled', tone: 'teal' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

export const compatibilityMeta: Record<CompatibilityStatus, StatusMeta> = {
  exact: { label: 'Exact match', tone: 'teal', dot: true },
  potential_alternative: { label: 'Potential alternative', tone: 'amber', dot: true },
  incompatible: { label: 'Incompatible', tone: 'red', dot: true },
  insufficient_information: { label: 'Insufficient information', tone: 'neutral', dot: true },
}

export const offerStatusMeta: Record<OfferStatus, StatusMeta> = {
  pending: { label: 'Pending', tone: 'amber', dot: true },
  accepted: { label: 'Accepted', tone: 'teal' },
  rejected: { label: 'Rejected', tone: 'neutral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
}

export const reservationStatusMeta: Record<ReservationStatus, StatusMeta> = {
  pending_confirmation: { label: 'Awaiting supplier', tone: 'amber', dot: true },
  active: { label: 'Active hold', tone: 'teal', dot: true },
  confirmed: { label: 'Confirmed order', tone: 'navy' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'red' },
}

export const stockStatusMeta: Record<StockStatus, StatusMeta> = {
  in_stock: { label: 'In stock', tone: 'teal' },
  low_stock: { label: 'Low stock', tone: 'amber', dot: true },
  out_of_stock: { label: 'Out of stock', tone: 'red' },
  archived: { label: 'Archived', tone: 'neutral' },
}

export const conditionLabel: Record<StockCondition, string> = {
  new: 'New',
  refurbished: 'Refurbished',
  used: 'Used',
}

export const sourceTypeLabel: Record<InventorySource, string> = {
  manual: 'Manual',
  csv: 'CSV import',
  excel: 'Excel import',
  paper: 'Paper register',
}

export const organizationTypeLabel: Record<OrganizationType, string> = {
  factory: 'Factory',
  dealer: 'Dealer',
  repair_shop: 'Repair shop',
}

export const verificationMeta: Record<VerificationStatus, StatusMeta> = {
  verified: { label: 'Verified', tone: 'teal' },
  unverified: { label: 'Unverified', tone: 'outline' },
}

/** Short human reference for UUIDs, e.g. 3F2A91B4. */
export function shortRef(id: string): string {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase()
}
