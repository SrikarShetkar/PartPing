import { Router } from 'express'
import { healthRouter } from './health.routes.js'
import { organizationsRouter } from './organizations.routes.js'
import { partsRouter } from './parts.routes.js'
import { inventoryRouter } from './inventory.routes.js'
import { requestsRouter } from './requests.routes.js'
import { dashboardRouter } from './dashboard.routes.js'
import { activityRouter } from './activity.routes.js'
import { offersRouter } from './offers.routes.js'
import { reservationsRouter } from './reservations.routes.js'
import { aiRouter } from './ai.routes.js'
import { importRouter } from './import.routes.js'

export const routes = Router()

routes.use('/health', healthRouter)
routes.use('/api/health', healthRouter)
routes.use('/api/ai', aiRouter)
routes.use('/api/organizations', organizationsRouter)
routes.use('/api/parts', partsRouter)
routes.use('/api/inventory', importRouter)
routes.use('/api/inventory', inventoryRouter)
routes.use('/api/requests', requestsRouter)
routes.use('/api/dashboard', dashboardRouter)
routes.use('/api/activity', activityRouter)
routes.use('/api/offers', offersRouter)
routes.use('/api/reservations', reservationsRouter)
