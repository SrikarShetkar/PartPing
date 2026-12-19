import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env, isDatabaseConfigured } from '../config/env.js'
import { HttpError } from '../utils/HttpError.js'

/**
 * Backend-only Supabase access.
 *
 * The service-role key bypasses Row Level Security and must never ship to the
 * frontend. When the database is not configured, callers receive a structured
 * 503 — there is no silent mock-data fallback anywhere in the API.
 */
let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isDatabaseConfigured()) {
    throw new HttpError(
      503,
      'DATABASE_UNAVAILABLE',
      'The database is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the backend environment.',
    )
  }
  if (!client) {
    client = createClient(env.SUPABASE_URL as string, env.SUPABASE_SERVICE_ROLE_KEY as string, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return client
}

export interface SupabaseErrorLike {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
}

const HTTP_BY_PG_CODE: Record<string, { status: number; code: string }> = {
  '23503': { status: 422, code: 'INVALID_REFERENCE' },
  '23505': { status: 409, code: 'DUPLICATE' },
  '23514': { status: 422, code: 'CONSTRAINT_VIOLATION' },
  '22P02': { status: 400, code: 'INVALID_INPUT' },
  '42P01': { status: 500, code: 'INTERNAL_ERROR' },
  'PGRST205': { status: 503, code: 'DATABASE_SCHEMA_NOT_APPLIED' },
}

/**
 * Translates PostgreSQL / PostgREST errors into the API error contract with
 * meaningful messages. Database function exceptions use prefixes such as
 * INSUFFICIENT_STOCK: to stay machine-readable.
 */
export function mapSupabaseError(error: unknown): HttpError {
  const like = (error ?? {}) as SupabaseErrorLike
  const message = like.message ?? 'Unexpected database error'
  const pgCode = like.code ?? ''

  const mapped = HTTP_BY_PG_CODE[pgCode]
  if (mapped) {
    const detail = like.details ? ` — ${like.details}` : ''
    const details = like.hint ?? like.details ?? undefined
    return new HttpError(
      mapped.status,
      mapped.code,
      mapped.code === 'DATABASE_SCHEMA_NOT_APPLIED'
        ? 'The Supabase database schema is not applied'
        : `${message}${detail}`,
      details,
    )
  }

  if (pgCode === 'P0001' || /^[A-Z_]+:/.test(message)) {
    const [rawPrefix, ...rest] = message.split(':')
    const prefix = (rawPrefix ?? '').trim()
    const text = rest.join(':').trim() || message
    switch (prefix.trim()) {
      case 'INSUFFICIENT_STOCK':
        return new HttpError(409, 'INSUFFICIENT_STOCK', text)
      case 'INVENTORY_NOT_FOUND':
        return new HttpError(404, 'NOT_FOUND', text)
      case 'RESERVATION_QUANTITY_INVALID':
      case 'RESERVATION_PRICE_INVALID':
        return new HttpError(422, 'VALIDATION_ERROR', text)
      case 'RESERVATION_NOT_CANCELLABLE':
      case 'RESERVATION_NOT_CONFIRMABLE':
        return new HttpError(409, 'TRANSITION_NOT_ALLOWED', text)
      default:
        return new HttpError(400, 'DATABASE_ERROR', text)
    }
  }

  return new HttpError(500, 'INTERNAL_ERROR', 'Unexpected database error')
}

/** Runs a promise with a timeout, used by the health check. */
export async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
