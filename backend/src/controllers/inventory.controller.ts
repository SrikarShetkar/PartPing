import type { Request, Response } from 'express'
import { asyncHandler } from '../utils/asyncHandler.js'
import { parseWith } from '../utils/parse.js'
import * as service from '../services/inventory.service.js'
import { idParamsSchema } from '../schemas/common.js'
import {
  createInventorySchema,
  listInventoryQuerySchema,
  updateInventorySchema,
  type CreateInventoryInput,
  type ListInventoryQuery,
  type UpdateInventoryInput,
} from '../schemas/inventory.js'

export const listInventory = asyncHandler(async (req: Request, res: Response) => {
  const query = parseWith(listInventoryQuerySchema, req.query, 'query') as ListInventoryQuery
  res.status(200).json(await service.listInventory(query))
})

export const getInventory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.getInventory(id))
})

export const createInventory = asyncHandler(async (req: Request, res: Response) => {
  const input = parseWith(createInventorySchema, req.body, 'body') as CreateInventoryInput
  res.status(201).json(await service.createInventory(input))
})

export const updateInventory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  const input = parseWith(updateInventorySchema, req.body, 'body') as UpdateInventoryInput
  res.status(200).json(await service.updateInventory(id, input))
})

export const removeInventory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = parseWith(idParamsSchema, req.params, 'params')
  res.status(200).json(await service.removeInventory(id))
})
