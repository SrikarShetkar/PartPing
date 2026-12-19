import { randomUUID } from 'node:crypto'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import { corsOrigins, env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFoundHandler } from './middleware/notFound.js'
import { routes } from './routes/index.js'
import { requestLogger } from './utils/logger.js'

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Non-browser clients (curl, server-to-server) send no Origin header.
    if (!origin) {
      callback(null, true)
      return
    }
    const isAllowed =
      corsOrigins.includes(origin) ||
      (env.NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/.test(origin))
    callback(null, isAllowed)
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
}

function requestContext(_req: Request, res: Response, next: NextFunction): void {
  const requestId = randomUUID()
  res.setHeader('X-Request-Id', requestId)
  res.locals.requestId = requestId
  next()
}

function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  next()
}

/**
 * Builds the Express application without opening a port, so tests and the
 * server entrypoint share exactly the same middleware stack.
 */
export function createApp(): express.Express {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(securityHeaders)
  app.use(cors(corsOptions))
  app.use(express.json({ limit: '1mb' }))
  app.use(requestContext)
  app.use(requestLogger)

  app.use('/', routes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
