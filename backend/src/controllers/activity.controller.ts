import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/activity.service.js'
import {
  listActivityQuerySchema,
  type ListActivityQueryInput,
} from '../schemas/read.js'

export const listActivity = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listActivityQuerySchema, req.query, 'query') as ListActivityQueryInput
  const { organizationId, entityType, ...paging } = query
  res.status(200).json(
    await service.listActivity({ ...paging, organizationId, entityType }),
  )
})
