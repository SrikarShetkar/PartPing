import { z } from 'zod'
import { listQuerySchema } from './common.js'

export const organizationTypeSchema = z.enum(['factory', 'dealer', 'repair_shop'])
export const verificationStatusSchema = z.enum(['unverified', 'verified'])

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(160),
  organizationType: organizationTypeSchema,
  industrialArea: z.string().trim().min(2).max(120),
  address: z.string().trim().min(2).max(240),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  contactName: z.string().trim().max(120).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  contactEmail: z
    .string()
    .trim()
    .email('Contact email must be a valid address')
    .max(160)
    .optional(),
  verificationStatus: verificationStatusSchema.optional(),
})

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>

export const listOrganizationsQuerySchema = listQuerySchema.extend({
  organizationType: organizationTypeSchema.optional(),
  industrialArea: z.string().trim().max(120).optional(),
  verificationStatus: verificationStatusSchema.optional(),
})

export type ListOrganizationsQuery = z.infer<typeof listOrganizationsQuerySchema>
