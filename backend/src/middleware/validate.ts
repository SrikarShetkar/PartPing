import type { NextFunction, Request, Response } from 'express'
import type { ZodType } from 'zod'
import { HttpError } from '../utils/HttpError.js'

type Source = 'body' | 'query' | 'params'

function validateSource<T>(source: Source, schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const raw = source === 'body' ? (req.body ?? {}) : req[source]
    const result = schema.safeParse(raw)

    if (!result.success) {
      next(
        HttpError.validation(
          `Request validation failed for ${source}`,
          result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      )
      return
    }

    if (source === 'body') {
      req.body = result.data
    } else if (source === 'query') {
      req.query = result.data as typeof req.query
    } else {
      req.params = result.data as typeof req.params
    }

    next()
  }
}

/**
 * Zod validation middleware foundation. Phase 2 routes will compose these with
 * request schemas before any controller or service runs.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return validateSource('body', schema)
}

export function validateQuery<T>(schema: ZodType<T>) {
  return validateSource('query', schema)
}

export function validateParams<T>(schema: ZodType<T>) {
  return validateSource('params', schema)
}
