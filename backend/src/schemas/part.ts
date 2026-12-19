import { z } from 'zod'
import { listQuerySchema } from './common.js'

export const partCategorySchema = z.enum(['bearing', 'sensor', 'belt', 'valve', 'other'])

export const specificationValueSchema = z.union([z.string().trim().max(120), z.number(), z.null()])

export const createPartSchema = z.object({
  category: partCategorySchema,
  manufacturer: z.string().trim().min(1).max(120),
  partNumber: z.string().trim().min(1).max(120),
  partName: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  specifications: z.record(z.string(), specificationValueSchema).default({}),
  unitOfMeasure: z.string().trim().min(1).max(20).default('pcs'),
})

export type CreatePartInput = z.infer<typeof createPartSchema>

export const listPartsQuerySchema = listQuerySchema.extend({
  category: partCategorySchema.optional(),
  manufacturer: z.string().trim().max(120).optional(),
})

export type ListPartsQuery = z.infer<typeof listPartsQuerySchema>

/** Uppercased, space-free form used for duplicate detection and search. */
export function normalizePartNumber(partNumber: string): string {
  return partNumber
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-/.]/g, '')
}
