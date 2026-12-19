import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65_535).default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:4173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  SERVICE_VERSION: z.string().default('0.1.0'),
  SUPABASE_URL: z.union([z.literal(''), z.url()]).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  // Gemini (extraction + import mapping assistance). Backend-only credentials.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(20_000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  // Delivery planning assumptions, applied only when a supplier-provided
  // estimate is missing. Always surfaced as labelled assumptions in responses.
  MATCH_HANDLING_MINUTES: z.coerce.number().int().min(0).max(1_440).default(45),
  MATCH_AVERAGE_SPEED_KMH: z.coerce.number().min(5).max(120).default(25),
  MATCH_DELIVERY_BASE_COST: z.coerce.number().min(0).default(150),
  MATCH_DELIVERY_COST_PER_KM: z.coerce.number().min(0).default(25),
  // Import guard rails.
  IMPORT_MAX_FILE_KB: z.coerce.number().int().min(64).max(10_240).default(2_048),
  IMPORT_MAX_ROWS: z.coerce.number().int().min(10).max(10_000).default(500),
})

export type Env = z.infer<typeof envSchema>

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid environment configuration — ${fields}`)
  }
  const value = parsed.data

  const hasUrl = Boolean(value.SUPABASE_URL)
  const hasKey = Boolean(value.SUPABASE_SERVICE_ROLE_KEY)
  if (hasUrl !== hasKey) {
    throw new Error(
      'Invalid environment configuration — SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be provided together',
    )
  }
  if (value.NODE_ENV === 'production' && !hasUrl) {
    throw new Error(
      'Invalid environment configuration — SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production',
    )
  }

  return value
}

export const env: Env = loadEnv()

export const corsOrigins: string[] = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0)

export function isDatabaseConfigured(): boolean {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
}

/** True when the Gemini client can be constructed (key presence only). */
export function isAiExtractionConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY)
}
