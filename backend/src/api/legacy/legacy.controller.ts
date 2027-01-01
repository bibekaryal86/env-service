import { AppNameParamSchema, type LegacyEnvDetailsResponse } from 'env-service-common'
import type { Request, Response } from 'express'

import { toLegacyEnvDetails } from '@/api/configs/configs.mapper'
import type { ConfigsService } from '@/api/configs/configs.service'

/**
 * The one endpoint kept from the old Spring Boot env-service, with the same path and response shape,
 * so that the apps that read their configuration from it keep working unchanged. Everything else is in /api/v2.
 */
export class LegacyController {
  constructor(private readonly service: ConfigsService) {}

  readConfigs = async (req: Request, _res: Response): Promise<LegacyEnvDetailsResponse> => {
    const { appName } = AppNameParamSchema.parse(req.params)
    const configs = await this.service.readConfigs(appName)
    return { envDetails: configs.map(toLegacyEnvDetails), errMsg: null }
  }
}
