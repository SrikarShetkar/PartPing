import { Router } from 'express'
import { listParts, getPart, createPart } from '../controllers/parts.controller.js'

export const partsRouter = Router()

partsRouter.get('/', listParts)
partsRouter.post('/', createPart)
partsRouter.get('/:id', getPart)
