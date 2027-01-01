import type { LegacyEnvDetailsResponse } from 'env-service-common'
import { type ErrorRequestHandler, Router } from 'express'

import type { ConfigsService } from '@/api/configs/configs.service'
import { LegacyController } from '@/api/legacy/legacy.controller'
import { logAndDescribe } from '@/middleware/errorHandler'
import { notFound } from '@/middleware/notFound'
import { requireBasicAuth } from '@/middleware/security'

/** Errors in the shape the old env-service used: { envDetails: null, errMsg } */
const legacyErrorHandler: ErrorRequestHandler = (err, req, res, next) => {
  const { appError, errMsg } = logAndDescribe(err, req)
  if (res.headersSent) {
    next(err)
    return
  }
  const body: LegacyEnvDetailsResponse = { envDetails: null, errMsg }
  res.status(appError.statusCode).json(body)
}

/**
 * Served under /api/v1, for the apps that read their configuration. Needs basic auth.
 * Only GET /api/v1/{appName} is kept; any other v1 request is answered 404 in the same shape.
 */
export function createLegacyRouter(service: ConfigsService): Router {
  const controller = new LegacyController(service)
  const router = Router()

  router.use(requireBasicAuth)

  router.get('/:appName', async (req, res, next) => {
    try {
      res.json(await controller.readConfigs(req, res))
    } catch (err) {
      next(err)
    }
  })

  router.use(notFound)
  router.use(legacyErrorHandler)
  return router
}
