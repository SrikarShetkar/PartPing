import { z } from 'zod'
import { listQuerySchema, uuidSchema } from './common.js'

export const listOffersQuerySchema = listQuerySchema.extend({
  requestId: uuidSchema.optional(),
  supplierOrganizationId: uuidSchema.optional(),
  status: z.enum(['pending', 'accepted', 'rejected', 'withdrawn']).optional(),
  compatibilityStatus: z
    .enum(['exact', 'potential_alternative', 'incompatible', 'insufficient_information'])
    .optional(),
})

export type ListOffersQueryInput = z.infer<typeof listOffersQuerySchema>

export const listReservationsQuerySchema = listQuerySchema.extend({
  status: z
    .enum(['pending_confirmation', 'active', 'confirmed', 'cancelled', 'expired'])
    .optional(),
  requesterOrganizationId: uuidSchema.optional(),
  supplierOrganizationId: uuidSchema.optional(),
})

export type ListReservationsQueryInput = z.infer<typeof listReservationsQuerySchema>

export const listActivityQuerySchema = listQuerySchema.extend({
  organizationId: uuidSchema.optional(),
  entityType: z.enum(['request', 'offer', 'reservation', 'inventory', 'organization']).optional(),
})

export type ListActivityQueryInput = z.infer<typeof listActivityQuerySchema>

export const dashboardSummaryQuerySchema = z.object({
  organizationId: uuidSchema.optional(),
})

export type DashboardSummaryQueryInput = z.infer<typeof dashboardSummaryQuerySchema>
