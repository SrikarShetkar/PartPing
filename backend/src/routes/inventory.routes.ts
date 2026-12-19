import { Router } from 'express'
import {
  listInventory,
  getInventory,
  createInventory,
  updateInventory,
  removeInventory,
} from '../controllers/inventory.controller.js'

export const inventoryRouter = Router()

inventoryRouter.get('/', listInventory)
inventoryRouter.post('/', createInventory)
inventoryRouter.get('/:id', getInventory)
inventoryRouter.patch('/:id', updateInventory)
inventoryRouter.delete('/:id', removeInventory)
