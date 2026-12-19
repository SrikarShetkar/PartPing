import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/organizations.service.js'
import {
  createOrganizationSchema,
  listOrganizationsQuerySchema,
  type CreateOrganizationInput,
  type ListOrganizationsQuery,
} from '../schemas/organization.js'
import { idParamsSchema } from '../schemas/common.js'

export const listOrganizations = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listOrganizationsQuerySchema, req.query, 'query') as ListOrganizationsQuery
  res.status(200).json(await service.listOrganizations(query))
})

export const getOrganization = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getOrganization(id))
})

export const createOrganization = asyncHandler(async (req: Request, res: Response) => {
  const input = parseWith(createOrganizationSchema, req.body, 'body') as CreateOrganizationInput
  res.status(201).json(await service.createOrganization(input))
})
