import { Router } from 'express'
import { listOffers, getOffer } from '../controllers/offers.controller.js'

export const offersRouter = Router()

offersRouter.get('/', listOffers)
offersRouter.get('/:id', getOffer)
