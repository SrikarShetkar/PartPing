import { GoogleGenAI, Type, type Schema } from '@google/genai'
import { env, isAiExtractionConfigured } from '../../config/env.js'
import { HttpError } from '../../utils/HttpError.js'
import { log } from '../../utils/logger.js'

/**
 * Backend-only Gemini access. The API key never leaves this process; the
 * frontend talks to /api/ai/* exclusively.
 *
 * The model is asked for structured JSON. Responses are parsed here and
 * validated with Zod by the caller — a syntactically valid but schema-invalid
 * response is rejected as AI_MALFORMED_RESPONSE rather than trusted.
 */

export type GeminiInvokeFn = (params: {
  model: string
  systemInstruction: string
  userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
  responseSchema: Schema
  abortSignal: AbortSignal
}) => Promise<string>

let invokeOverride: GeminiInvokeFn | null = null

/** Tests use this to simulate provider behaviour without network access. */
export function overrideGeminiInvokeForTests(fn: GeminiInvokeFn | null): void {
  invokeOverride = fn
}

const defaultInvoke: GeminiInvokeFn = async (params) => {
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY as string })
  const response = await client.models.generateContent({
    model: params.model,
    contents: [{ role: 'user', parts: params.userParts }],
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
      abortSignal: params.abortSignal,
    },
  })
  return response.text ?? ''
}

function isTransientStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504
}

function statusToHttpError(status: number, message: string): HttpError {
  if (status === 401 || status === 403) {
    return new HttpError(
      502,
      'AI_PROVIDER_ERROR',
      `Gemini rejected the request — check GEMINI_API_KEY (${message}).`,
    )
  }
  if (status === 404) {
    return new HttpError(
      502,
      'AI_MODEL_UNAVAILABLE',
      `Model ${env.GEMINI_MODEL} is not available to this API key — set GEMINI_MODEL to a model you can access (${message}).`,
    )
  }
  if (status === 429) {
    return new HttpError(429, 'AI_RATE_LIMITED', 'Gemini rate limit reached. Try again shortly.')
  }
  if (status >= 500) {
    return new HttpError(502, 'AI_PROVIDER_ERROR', `Gemini server error — ${message}`)
  }
  return new HttpError(502, 'AI_PROVIDER_ERROR', `Gemini request failed — ${message}`)
}

export interface GeminiJsonRequest {
  systemInstruction: string
  userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
  responseSchema: Schema
}

/**
 * Calls Gemini with structured JSON output, a hard timeout and bounded retries
 * on transient failures (rate limits, 5xx, network errors, timeouts). Returns
 * the parsed JSON value. Never fabricates a response on failure.
 */
export async function generateStructuredJson(request: GeminiJsonRequest): Promise<unknown> {
  if (!isAiExtractionConfigured()) {
    throw new HttpError(
      503,
      'AI_NOT_CONFIGURED',
      'AI extraction is not configured. Set GEMINI_API_KEY (and optionally GEMINI_MODEL) in the backend environment.',
    )
  }

  const invoke = invokeOverride ?? defaultInvoke
  const maxAttempts = 1 + Math.max(0, env.GEMINI_MAX_RETRIES)
  let lastError: HttpError = new HttpError(502, 'AI_PROVIDER_ERROR', 'Gemini request failed')

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), env.GEMINI_TIMEOUT_MS)
    try {
      const text = await invoke({
        model: env.GEMINI_MODEL,
        systemInstruction: request.systemInstruction,
        userParts: request.userParts,
        responseSchema: request.responseSchema,
        abortSignal: abort.signal,
      })
      if (text.trim().length === 0) {
        throw new HttpError(502, 'AI_MALFORMED_RESPONSE', 'Gemini returned an empty response.')
      }
      try {
        return JSON.parse(text) as unknown
      } catch {
        throw new HttpError(
          502,
          'AI_MALFORMED_RESPONSE',
          'Gemini returned a response that is not valid JSON.',
        )
      }
    } catch (error) {
      if (error instanceof HttpError) throw error

      const status = (error as { status?: number }).status
      const message = error instanceof Error ? error.message : 'unknown error'

      if (status !== undefined) {
        if (!isTransientStatus(status) || attempt === maxAttempts) {
          throw statusToHttpError(status, message)
        }
        lastError = statusToHttpError(status, message)
      } else if (abort.signal.aborted) {
        if (attempt === maxAttempts) {
          throw new HttpError(
            504,
            'AI_TIMEOUT',
            `Gemini did not respond within ${env.GEMINI_TIMEOUT_MS} ms after ${maxAttempts} attempt(s).`,
          )
        }
        lastError = new HttpError(504, 'AI_TIMEOUT', 'Gemini request timed out; retrying.')
      } else if (attempt === maxAttempts) {
        throw new HttpError(502, 'AI_PROVIDER_ERROR', `Could not reach Gemini — ${message}`)
      } else {
        lastError = new HttpError(502, 'AI_PROVIDER_ERROR', `Could not reach Gemini — ${message}`)
      }

      log('warn', 'Gemini transient failure; retrying with backoff', {
        attempt,
        maxAttempts,
        status: status ?? null,
      })
      await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** (attempt - 1)))
    } finally {
      clearTimeout(timer)
    }
  }

  throw lastError
}

/** Convenience re-export so callers can build response schemas. */
export { Type as GeminiType }
