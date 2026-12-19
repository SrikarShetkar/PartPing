import { Router } from 'express'
import { getSummary } from '../controllers/dashboard.controller.js'

export const dashboardRouter = Router()

dashboardRouter.get('/summary', getSummary)
