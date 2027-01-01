import type { LegacyEnvDetailsResponse } from 'env-service-common'
import { type ErrorRequestHandler, type RequestHandler, Router } from 'express'

import type { ConfigsService } from '@/api/configs/configs.service'
import { LegacyController } from '@/api/legacy/legacy.controller'
import { GoneError } from '@/errors'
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

type Params = Record<string, string>

/** The routes of the old env-service that changed data or listed apps, and what replaced them in /api/v2. */
interface RemovedRoute {
  method: 'get' | 'post' | 'put' | 'delete'
  path: string
  /** What to call instead, as shown in the message */
  replacement: (params: Params) => string
  /** The v2 URL for the Link header, where one replaces this route exactly */
  successor?: (params: Params) => string
}

const enc = encodeURIComponent

export const removedRoutes: RemovedRoute[] = [
  {
    method: 'get',
    path: '/appNames',
    replacement: () => 'use GET /api/v2/apps',
    successor: () => '/api/v2/apps',
  },
  {
    method: 'delete',
    path: '/appNames',
    replacement: () =>
      'an app is now dropped when its last configuration is deleted with DELETE /api/v2/apps/{appName}/configs/{id}',
  },
  {
    method: 'post',
    path: '/:appName',
    replacement: ({ appName }) => `use POST /api/v2/apps/${appName}/configs`,
    successor: ({ appName }) => `/api/v2/apps/${enc(appName!)}/configs`,
  },
  {
    method: 'put',
    path: '/:appName/:id',
    replacement: ({ appName, id }) => `use PUT /api/v2/apps/${appName}/configs/${id}`,
    successor: ({ appName, id }) => `/api/v2/apps/${enc(appName!)}/configs/${enc(id!)}`,
  },
  {
    method: 'delete',
    path: '/:appName/:name',
    replacement: ({ appName }) =>
      `use DELETE /api/v2/apps/${appName}/configs/{id}, with the id from GET /api/v2/apps/${appName}/configs`,
  },
]

/** Answers 410 Gone, naming the v2 route to call instead and giving it in a Link header where there is one. */
const gone =
  ({ replacement, successor }: RemovedRoute): RequestHandler =>
  (req, res, next) => {
    const params = req.params as Params
    if (successor) res.setHeader('Link', `<${successor(params)}>; rel="successor-version"`)
    next(new GoneError(`${req.method} ${req.originalUrl} was removed: ${replacement(params)}`))
  }

/**
 * Served under /api/v1, for the apps that read their configuration. Needs basic auth.
 * Only GET /api/v1/{appName} is kept. The other routes of the old env-service are answered 410 Gone,
 * with the v2 route to call instead; any other v1 request is answered 404. Both in the same shape.
 */
export function createLegacyRouter(service: ConfigsService): Router {
  const controller = new LegacyController(service)
  const router = Router()

  router.use(requireBasicAuth)

  // Before GET /:appName, which would otherwise read /appNames as an app of that name
  for (const route of removedRoutes) router[route.method](route.path, gone(route))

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
