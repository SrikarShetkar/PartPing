import { createApp } from './app.js'
import { env, isDatabaseConfigured } from './config/env.js'
import { log } from './utils/logger.js'

const app = createApp()

const server = app.listen(env.PORT, () => {
  log('info', `PartPing API listening on http://localhost:${env.PORT}`, {
    environment: env.NODE_ENV,
    version: env.SERVICE_VERSION,
    database: isDatabaseConfigured() ? 'configured' : 'not configured',
  })
})

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    log('error', `Port ${env.PORT} is already in use`, { port: env.PORT })
  } else {
    log('error', 'Server failed to start', { message: error.message })
  }
  process.exitCode = 1
})

function shutdown(signal: string): void {
  log('info', `Received ${signal}, shutting down gracefully`)
  server.close(() => {
    process.exit(0)
  })
  // Force exit if connections do not drain.
  setTimeout(() => process.exit(1), 5_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
