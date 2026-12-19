import type { Request, Response } from 'express'
import { buildHealthPayload } from '../services/health.service.js'

export async function getHealth(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await buildHealthPayload())
}
