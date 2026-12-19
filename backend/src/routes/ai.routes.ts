import { Router } from 'express'
import { extractRequestHandler } from '../controllers/ai.controller.js'

export const aiRouter = Router()

aiRouter.post('/extract-request', extractRequestHandler)
