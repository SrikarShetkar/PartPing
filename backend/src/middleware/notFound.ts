import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../utils/HttpError.js'

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(HttpError.notFound(`Route ${req.method} ${req.originalUrl} not found`))
}
