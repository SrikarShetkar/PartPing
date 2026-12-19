import { z } from 'zod'
import { listQuerySchema, uuidSchema } from './common.js'
import { partCategorySchema } from './part.js'

export const stockStatusSchema = z.enum(['in_stock', 'low_stock', 'out_of_stock', 'archived'])
export const stockConditionSchema = z.enum(['new', 'refurbished', 'used'])
export const inventorySourceSchema = z.enum(['manual', 'csv', 'excel', 'paper'])

const LOW_STOCK_THRESHOLD = 2

export function deriveStockStatus(quantityAvailable: number): 'in_stock' | 'low_stock' | 'out_of_stock' {
  if (quantityAvailable <= 0) return 'out_of_stock'
  if (quantityAvailable <= LOW_STOCK_THRESHOLD) return 'low_stock'
  return 'in_stock'
}

export const createInventorySchema = z.object({
  organizationId: uuidSchema,
  partId: uuidSchema,
  quantityAvailable: z
    .number({ message: 'Quantity available must be a number' })
    .int('Quantity available must be a whole number')
    .min(0, 'Quantity available cannot be negative'),
  unitPrice: z
    .number({ message: 'Unit price must be a number' })
    .min(0, 'Unit price cannot be negative'),
  currency: z
    .string()
    .trim()
    .length(3, 'Currency must be a 3-letter code')
    .transform((value) => value.toUpperCase())
    .default('INR'),
  condition: stockConditionSchema.default('new'),
  stockStatus: stockStatusSchema.optional(),
  sourceType: inventorySourceSchema.default('manual'),
  lastVerifiedAt: z.iso.datetime().optional(),
})

export type CreateInventoryInput = z.infer<typeof createInventorySchema>

export const updateInventorySchema = z
  .object({
    quantityAvailable: z
      .number({ message: 'Quantity available must be a number' })
      .int('Quantity available must be a whole number')
      .min(0, 'Quantity available cannot be negative')
      .optional(),
    unitPrice: z.number().min(0, 'Unit price cannot be negative').optional(),
    condition: stockConditionSchema.optional(),
    stockStatus: stockStatusSchema.optional(),
    lastVerifiedAt: z.iso.datetime().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')

export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>

export const listInventoryQuerySchema = listQuerySchema.extend({
  organizationId: uuidSchema.optional(),
  partId: uuidSchema.optional(),
  category: partCategorySchema.optional(),
  stockStatus: stockStatusSchema.optional(),
  condition: stockConditionSchema.optional(),
})

export type ListInventoryQuery = z.infer<typeof listInventoryQuerySchema>
