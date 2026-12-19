import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/requests.service.js'
import { idParamsSchema } from '../schemas/common.js'
import {
  createRequestSchema,
  listRequestsQuerySchema,
  updateRequestSchema,
  type CreateRequestInput,
  type ListRequestsQuery,
  type UpdateRequestInput,
} from '../schemas/request.js'

export const listRequests = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listRequestsQuerySchema, req.query, 'query') as ListRequestsQuery
  res.status(200).json(await service.listRequests(query))
})

export const getRequest = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getRequest(id))
})

export const createRequest = asyncHandler(async (req: Request, res: Response) => {
  const input = parseWith(createRequestSchema, req.body, 'body') as CreateRequestInput
  res.status(201).json(await service.createRequest(input))
})

export const updateRequest = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  const input = parseWith(updateRequestSchema, req.body, 'body') as UpdateRequestInput
  res.status(200).json(await service.updateRequest(id, input))
})

export const cancelRequest = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.cancelRequest(id))
})
