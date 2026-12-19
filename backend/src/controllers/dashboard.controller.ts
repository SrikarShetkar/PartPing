import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/dashboard.service.js'
import {
  dashboardSummaryQuerySchema,
  type DashboardSummaryQueryInput,
} from '../schemas/read.js'

export const getSummary = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(dashboardSummaryQuerySchema, req.query, 'query') as DashboardSummaryQueryInput
  res.status(200).json(await service.getDashboardSummary(query.organizationId))
})
