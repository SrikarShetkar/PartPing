import { Router } from 'express'
import {
  listOrganizations,
  getOrganization,
  createOrganization,
} from '../controllers/organizations.controller.js'

export const organizationsRouter = Router()

organizationsRouter.get('/', listOrganizations)
organizationsRouter.post('/', createOrganization)
organizationsRouter.get('/:id', getOrganization)
