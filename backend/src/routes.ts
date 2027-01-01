import { Router } from 'express'

import { MongoConfigsRepository } from '@/api/configs/configs.repository'
import { createConfigsRouter } from '@/api/configs/configs.router'
import { ConfigsService } from '@/api/configs/configs.service'
import type { ConfigsRepository } from '@/api/configs/configs.types'
import { createLegacyRouter } from '@/api/legacy/legacy.router'

export type AppDependencies = {
  repository?: ConfigsRepository
}

export function createRouters({ repository = new MongoConfigsRepository() }: AppDependencies = {}) {
  const service = new ConfigsService(repository)

  /** Everything mounted here is served under /api/v2, for the frontend */
  const v2Router = Router()
  v2Router.use('/apps', createConfigsRouter(service))

  /** Served under /api/v1, the API of the old env-service, for the apps that read their configuration */
  const v1Router = createLegacyRouter(service)

  return { v1Router, v2Router }
}
