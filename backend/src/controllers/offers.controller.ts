import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/offers.service.js'
import { idParamsSchema } from '../schemas/common.js'
import {
  listOffersQuerySchema,
  type ListOffersQueryInput,
} from '../schemas/read.js'

export const listOffers = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listOffersQuerySchema, req.query, 'query') as ListOffersQueryInput
  const { supplierOrganizationId, requestId, status, compatibilityStatus, ...paging } = query
  res.status(200).json(
    await service.listOffers({
      ...paging,
      requestId,
      supplierOrganizationId,
      status,
      compatibilityStatus,
    }),
  )
})

export const getOffer = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getOffer(id))
})
