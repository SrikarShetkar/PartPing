import { z } from 'zod'
import { listQuerySchema, uuidSchema } from './common.js'
import { partCategorySchema, specificationValueSchema } from './part.js'

export const requestUrgencySchema = z.enum(['normal', 'high', 'critical'])
export const requestStatusSchema = z.enum(['open', 'matched', 'reserved', 'fulfilled', 'cancelled'])

/** Forward-only lifecycle with cancellation from any live state. */
export const REQUEST_TRANSITIONS: Record<string, string[]> = {
  open: ['open', 'matched', 'reserved', 'cancelled'],
  matched: ['matched', 'reserved', 'cancelled'],
  reserved: ['reserved', 'fulfilled', 'cancelled'],
  fulfilled: ['fulfilled'],
  cancelled: ['cancelled'],
}

export const createRequestSchema = z.object({
  requesterOrganizationId: uuidSchema,
  rawDescription: z.string().trim().max(4000).optional(),
  requestedCategory: partCategorySchema.optional(),
  requestedPartNumber: z.string().trim().min(1, 'Requested part number is required').max(120),
  requiredSpecifications: z.record(z.string(), specificationValueSchema).default({}),
  quantity: z
    .number({ message: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1'),
  urgency: requestUrgencySchema.default('normal'),
  productionLossPerHour: z
    .number({ message: 'Production loss per hour must be a number' })
    .min(0, 'Production loss per hour cannot be negative')
    .default(0),
  requiredBy: z.iso.datetime().optional(),
  deliveryAddress: z.string().trim().max(240).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
})

export type CreateRequestInput = z.infer<typeof createRequestSchema>

export const updateRequestSchema = z
  .object({
    status: requestStatusSchema.optional(),
    rawDescription: z.string().trim().max(4000).optional(),
    deliveryAddress: z.string().trim().max(240).optional(),
    requiredBy: z.iso.datetime().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')

export type UpdateRequestInput = z.infer<typeof updateRequestSchema>

export const listRequestsQuerySchema = listQuerySchema.extend({
  status: requestStatusSchema.optional(),
  urgency: requestUrgencySchema.optional(),
  requesterOrganizationId: uuidSchema.optional(),
})

export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>
