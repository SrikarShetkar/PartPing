import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../utils/HttpError.js'
import { log } from '../utils/logger.js'

function isBodyParseError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: unknown }).type === 'entity.parse.failed'
  )
}

/**
 * Centralized error handler. Every error leaves the API as
 * { error: { code, message, details?, requestId? } }.
 */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err)
    return
  }

  if (isBodyParseError(err)) {
    res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'Malformed JSON body',
        requestId: res.locals.requestId,
      },
    })
    return
  }

  const isHttp = err instanceof HttpError
  const status = isHttp ? err.status : 500
  const code = isHttp ? err.code : 'INTERNAL_ERROR'

  if (status >= 500) {
    log('error', 'unhandled request error', {
      path: req.originalUrl,
      message: err instanceof Error ? err.message : String(err),
    })
  }

  const message =
    status >= 500 && !isHttp
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Unexpected error'

  res.status(status).json({
    error: {
      code,
      message,
      ...(isHttp && err.details !== undefined ? { details: err.details } : {}),
      requestId: res.locals.requestId,
    },
  })
}
