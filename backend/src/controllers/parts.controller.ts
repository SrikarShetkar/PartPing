import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/parts.service.js'
import { idParamsSchema } from '../schemas/common.js'
import {
  createPartSchema,
  listPartsQuerySchema,
  type CreatePartInput,
  type ListPartsQuery,
} from '../schemas/part.js'

export const listParts = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listPartsQuerySchema, req.query, 'query') as ListPartsQuery
  res.status(200).json(await service.listParts(query))
})

export const getPart = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getPart(id))
})

export const createPart = asyncHandler(async (req: Request, res: Response) => {
  const input = parseWith(createPartSchema, req.body, 'body') as CreatePartInput
  res.status(201).json(await service.createPart(input))
})
