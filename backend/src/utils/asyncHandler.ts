import type { NextFunction, Request, RequestHandler, Response } from 'express'

/**
 * Wraps async route handlers so rejected promises reach the error handler.
 * Express 5 also forwards async rejections, but this keeps intent explicit and
 * works for handlers composed outside the router.
 */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}
