import { Router } from 'express'
import {
  listRequests,
  getRequest,
  createRequest,
  updateRequest,
  cancelRequest,
} from '../controllers/requests.controller.js'
import { requestMatchesHandler } from '../controllers/matches.controller.js'

export const requestsRouter = Router()

requestsRouter.get('/', listRequests)
requestsRouter.post('/', createRequest)
requestsRouter.get('/:id', getRequest)
requestsRouter.patch('/:id', updateRequest)
requestsRouter.post('/:id/cancel', cancelRequest)
requestsRouter.get('/:id/matches', requestMatchesHandler)
