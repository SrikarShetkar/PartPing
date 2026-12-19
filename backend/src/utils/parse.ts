import type { ZodType } from 'zod'
import { HttpError } from './HttpError.js'

/**
 * Parses and validates a request payload, throwing the API's structured 422
 * error contract on failure.
 */
export function parseWith<T>(schema: ZodType<T>, value: unknown, source: 'body' | 'query' | 'params'): T {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw HttpError.validation(
      `Request validation failed for ${source}`,
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    )
  }
  return result.data
}
