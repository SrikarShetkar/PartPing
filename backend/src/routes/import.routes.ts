import { Router } from 'express'
import {
  previewImportHandler,
  confirmImportHandler,
  importHistoryHandler,
} from '../controllers/import.controller.js'

export const importRouter = Router()

importRouter.post('/import/preview', previewImportHandler)
importRouter.post('/import/confirm', confirmImportHandler)
importRouter.get('/import/history', importHistoryHandler)
