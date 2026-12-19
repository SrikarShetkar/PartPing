import { env, isAiExtractionConfigured, isDatabaseConfigured } from '../config/env.js'
import { getSupabase, withTimeout } from './supabase.js'

export interface HealthCheck {
  status: string
  detail: string
}

export interface HealthPayload {
  status: string
  service: string
  version: string
  environment: string
  timestamp: string
  uptimeSeconds: number
  checks: Record<string, HealthCheck>
}

/**
 * Health is reported honestly: the HTTP foundation is running, and the
 * database check reflects a real connectivity probe — never a mock.
 */
export async function buildHealthPayload(): Promise<HealthPayload> {
  let database: HealthCheck
  if (!isDatabaseConfigured()) {
    database = {
      status: 'not_configured',
      detail: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to connect the database',
    }
  } else {
    try {
      const db = getSupabase()
      const result = await withTimeout(
        Promise.resolve(db.from('organizations').select('id').limit(1)),
        3000,
      )
      if (result.error) {
        database = {
          status: 'error',
          detail: `Supabase query failed — ${result.error.message ?? 'unknown database error'}`,
        }
      } else {
        database = { status: 'ok', detail: 'Supabase PostgreSQL reachable' }
      }
    } catch (error) {
      database = {
        status: 'error',
        detail: `Supabase unreachable — ${error instanceof Error ? error.message : 'unknown error'}`,
      }
    }
  }

  return {
    status: 'ok',
    service: 'partping-api',
    version: env.SERVICE_VERSION,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    checks: {
      api: {
        status: 'ok',
        detail: 'HTTP foundation responding',
      },
      database,
      aiExtraction: isAiExtractionConfigured()
        ? {
            status: 'configured',
            detail: `Gemini extraction enabled with model ${env.GEMINI_MODEL}. Live verification runs on first use.`,
          }
        : {
            status: 'not_configured',
            detail: 'Set GEMINI_API_KEY and GEMINI_MODEL to enable AI extraction (manual entry remains available)',
          },
    },
  }
}
