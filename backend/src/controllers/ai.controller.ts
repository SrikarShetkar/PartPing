import multer from 'multer'
import type { Request, Response } from 'express'
import { HttpError } from '../utils/HttpError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { z } from 'zod'
import { extractRequest } from '../services/ai/extraction.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4, fieldSize: 8192 },
})

const descriptionSchema = z
  .string()
  .trim()
  .min(10, 'Describe the requirement in at least 10 characters')
  .max(4000, 'Keep the description under 4000 characters')

const IMAGE_MIME_PREFIXES = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif']

function runMulter(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    upload.single('image')(req, res, (error: unknown) => {
      if (error) {
        if (error instanceof multer.MulterError) {
          if (error.code === 'LIMIT_FILE_SIZE') {
            reject(new HttpError(422, 'VALIDATION_ERROR', 'Image exceeds the 5 MB limit.'))
            return
          }
          reject(new HttpError(422, 'VALIDATION_ERROR', `Upload rejected — ${error.message}.`))
          return
        }
        reject(new HttpError(400, 'INVALID_INPUT', 'Malformed multipart upload.'))
        return
      }
      resolve()
    })
  })
}

/**
 * POST /api/ai/extract-request
 * multipart/form-data: description (required string), image (optional file).
 *
 * The LLM extracts and normalizes explicit information only. The response is
 * reviewed and edited by the user before a request is created — nothing is
 * persisted by this endpoint.
 */
export const extractRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  await runMulter(req, res)

  const description = descriptionSchema.safeParse(
    typeof req.body.description === 'string' ? req.body.description : '',
  )
  if (!description.success) {
    throw HttpError.validation('Request validation failed for body', [
      { path: 'description', message: description.error.issues[0]?.message ?? 'Invalid description' },
    ])
  }

  let image: { mimeType: string; base64: string } | null = null
  const file = req.file
  if (file) {
    if (!IMAGE_MIME_PREFIXES.some((prefix) => file.mimetype.startsWith(prefix))) {
      throw new HttpError(
        422,
        'VALIDATION_ERROR',
        'Unsupported image type. Upload a PNG, JPEG, WebP or HEIC photo of the label.',
      )
    }
    image = { mimeType: file.mimetype, base64: file.buffer.toString('base64') }
  }

  const payload = await extractRequest({ description: description.data, image })
  res.status(200).json(payload)
})
