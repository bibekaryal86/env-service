import { permissions } from 'env-service-common'
import { Router } from 'express'

import { ConfigsController } from '@/api/configs/configs.controller'
import type { ConfigsService } from '@/api/configs/configs.service'
import { handleRoute } from '@/lib/requestResponse'
import { requirePermission } from '@/middleware/security'

/** Served under /api/v2/apps, for the frontend. Needs a bearer token from the auth service. */
export function createConfigsRouter(service: ConfigsService): Router {
  const controller = new ConfigsController(service)
  const router = Router()

  router.get('/', requirePermission(permissions.configs.read), handleRoute(controller.readApps))
  router.get('/:appName/configs', requirePermission(permissions.configs.read), handleRoute(controller.readConfigs))
  router.post('/:appName/configs', requirePermission(permissions.configs.create), handleRoute(controller.createConfig))
  router.put(
    '/:appName/configs/:id',
    requirePermission(permissions.configs.update),
    handleRoute(controller.updateConfig),
  )
  router.delete(
    '/:appName/configs/:id',
    requirePermission(permissions.configs.delete),
    handleRoute(controller.deleteConfig),
  )

  return router
}
