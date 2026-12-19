import multer from 'multer'
import { z } from 'zod'
import type { Request, Response } from 'express'
import { HttpError } from '../utils/HttpError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import { env } from '../config/env.js'
import {
  previewImport,
  confirmImport,
  listImportHistory,
  type ConfirmImportInput,
} from '../services/import/import.service.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.IMPORT_MAX_FILE_KB * 1024,
    files: 1,
    fields: 4,
  },
})

const confirmSchema = z.object({
  importId: z.string().uuid('Must be a valid import id'),
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().min(1),
        action: z.enum(['import', 'skip']),
        category: z.enum(['bearing', 'sensor', 'belt', 'valve', 'other']),
        manufacturer: z.string().trim().max(120).nullable().optional(),
        partNumber: z.string().trim().max(120).nullable().optional(),
        partName: z.string().trim().max(200).nullable().optional(),
        specifications: z.record(z.string(), z.union([z.string(), z.number(), z.null()])).optional(),
        quantity: z.number().int().min(0).nullable().optional(),
        unitPrice: z.number().min(0).nullable().optional(),
      }),
    )
    .min(1, 'At least one row is required')
    .max(1000),
})

const historyQuerySchema = z.object({
  organizationId: z.string().uuid().optional(),
})

/**
 * POST /api/inventory/import/preview
 * multipart/form-data: file (CSV/XLSX), organizationId (field).
 * Parses and normalizes the file; nothing is written to the catalog or
 * inventory. A queued import job is created for the confirm step.
 */
export const previewImportHandler = asyncHandler(async (req: Request, res: Response) => {
  await new Promise<void>((resolve, reject) => {
    upload.single('file')(req, res, (error) => {
      if (error) {
        if (error instanceof multer.MulterError) {
          if (error.code === 'LIMIT_FILE_SIZE') {
            reject(
              new HttpError(
                422,
                'FILE_TOO_LARGE',
                `File exceeds the ${env.IMPORT_MAX_FILE_KB} KB import limit.`,
              ),
            )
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

  const organizationId = typeof req.body.organizationId === 'string' ? req.body.organizationId : ''
  if (!z.string().uuid().safeParse(organizationId).success) {
    throw HttpError.validation('Request validation failed for body', [
      { path: 'organizationId', message: 'A valid organizationId is required' },
    ])
  }
  if (!req.file) {
    throw HttpError.validation('Request validation failed for body', [
      { path: 'file', message: 'A CSV or XLSX file is required' },
    ])
  }

  const response = await previewImport({
    organizationId,
    filename: req.file.originalname,
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
  })
  res.status(200).json(response)
})

/**
 * POST /api/inventory/import/confirm
 * Applies the reviewed rows. Idempotent: confirming a completed import again
 * returns its summary without writing anything.
 */
export const confirmImportHandler = asyncHandler(async (req: Request, res: Response) => {
  const input = parseWith(confirmSchema, req.body, 'body') as ConfirmImportInput
  res.status(200).json(await confirmImport(input))
})

/** GET /api/inventory/import/history?organizationId= */
export const importHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(historyQuerySchema, req.query, 'query')
  res.status(200).json({ data: await listImportHistory(query.organizationId) })
})
