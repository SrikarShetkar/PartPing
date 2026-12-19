import type { Request, Response } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import { idParamsSchema } from '../schemas/common.js'
import { getRequestMatches as loadRequestMatches } from '../services/matching/matching.service.js'

const matchesQuerySchema = z.object({
  lossPerHour: z.coerce.number().min(0).max(100_000_000).optional(),
})

/**
 * GET /api/requests/:id/matches
 *
 * Retrieves candidate inventory from nearby organizations, classifies technical
 * compatibility deterministically and ranks eligible suppliers by
 * downtime-adjusted economic cost. Alternatives are returned separately and
 * never ranked; incompatible candidates are never recommended.
 */
export const requestMatchesHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  const query = parseWith(matchesQuerySchema, req.query, 'query')
  res.status(200).json(await loadRequestMatches(id, query.lossPerHour))
})
