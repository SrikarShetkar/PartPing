import { z } from 'zod'

export const uuidSchema = z.string().uuid('Must be a valid id')

export const idParamsSchema = z.object({
  id: uuidSchema,
})

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
})

export function sanitizeSearch(value: string): string {
  // Strips characters that PostgREST or-chaining and LIKE patterns treat as
  // syntax, so user input can never reshape the filter expression.
  return value.replace(/[%_(),\\]/g, ' ').trim()
}

export function buildPaginationMeta(page: number, pageSize: number, total: number) {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}
