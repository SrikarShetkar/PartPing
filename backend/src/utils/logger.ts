import type { NextFunction, Request, Response } from 'express'
import { env } from '../config/env.js'

const levels = ['debug', 'info', 'warn', 'error'] as const

function shouldLog(level: (typeof levels)[number]): boolean {
  if (env.LOG_LEVEL === 'silent') return false
  return levels.indexOf(level) >= levels.indexOf(env.LOG_LEVEL as (typeof levels)[number])
}

export function log(level: (typeof levels)[number], message: string, meta?: Record<string, unknown>) {
  if (!shouldLog(level)) return
  const line = `[partping] ${level.toUpperCase()} ${message}`
  if (meta && Object.keys(meta).length > 0) {
    console.log(line, JSON.stringify(meta))
  } else {
    console.log(line)
  }
}

/**
 * Minimal request logger. Skips successful health checks so process managers
 * do not flood the log.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startedAt = process.hrtime.bigint()
  res.on('finish', () => {
    if (req.path === '/health' || req.path === '/api/health') return
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000
    log('info', 'request', {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      ms: Math.round(durationMs * 10) / 10,
    })
  })
  next()
}
