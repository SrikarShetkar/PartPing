import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/reservations.service.js'
import { idParamsSchema } from '../schemas/common.js'
import {
  listReservationsQuerySchema,
  type ListReservationsQueryInput,
} from '../schemas/read.js'

export const listReservations = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listReservationsQuerySchema, req.query, 'query') as ListReservationsQueryInput
  const { requesterOrganizationId, supplierOrganizationId, status, ...paging } = query
  res.status(200).json(
    await service.listReservations({
      ...paging,
      status,
      requesterOrganizationId,
      supplierOrganizationId,
    }),
  )
})

export const getReservation = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getReservation(id))
})
