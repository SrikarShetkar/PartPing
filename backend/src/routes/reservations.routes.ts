import { Router } from 'express'
import { listReservations, getReservation } from '../controllers/reservations.controller.js'

export const reservationsRouter = Router()

reservationsRouter.get('/', listReservations)
reservationsRouter.get('/:id', getReservation)
