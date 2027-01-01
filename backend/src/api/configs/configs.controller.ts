import {
  AppNameParamSchema,
  ConfigParamsSchema,
  ConfigUpsertSchema,
  permissions,
  ReadConfigsQuerySchema,
} from 'env-service-common'
import type { Request, Response } from 'express'

import { toAppDtos, toConfigDto, toConfigDtos } from '@/api/configs/configs.mapper'
import type { ConfigsService } from '@/api/configs/configs.service'
import { checkPermission } from '@/lib/permission'
import { okResponse } from '@/lib/requestResponse'

export class ConfigsController {
  constructor(private readonly service: ConfigsService) {}

  readApps = async (_req: Request, _res: Response) => {
    const apps = await this.service.listApps()
    return okResponse(toAppDtos(apps))
  }

  readConfigs = async (req: Request, _res: Response) => {
    const { appName } = AppNameParamSchema.parse(req.params)
    const { decrypted } = ReadConfigsQuerySchema.parse(req.query)
    // reading needs ENVSVC_CONFIG_READ (checked by the router), decrypting ENVSVC_CONFIG_DECRYPT too
    if (decrypted) checkPermission(req, true, permissions.configs.decrypt)
    const configs = await this.service.readConfigs(appName, { decrypted })
    return okResponse(toConfigDtos(configs))
  }

  createConfig = async (req: Request, _res: Response) => {
    const { appName } = AppNameParamSchema.parse(req.params)
    const request = ConfigUpsertSchema.parse(req.body)
    const config = await this.service.createConfig(appName, request)
    return okResponse([toConfigDto(config)], { crud: { insertedRowsCount: 1 } })
  }

  updateConfig = async (req: Request, _res: Response) => {
    const { appName, id } = ConfigParamsSchema.parse(req.params)
    const request = ConfigUpsertSchema.parse(req.body)
    const config = await this.service.updateConfig(appName, id, request)
    return okResponse([toConfigDto(config)], { crud: { updatedRowsCount: 1 } })
  }

  deleteConfig = async (req: Request, _res: Response) => {
    const { appName, id } = ConfigParamsSchema.parse(req.params)
    await this.service.deleteConfig(appName, id)
    return okResponse([], { crud: { deletedRowsCount: 1 } })
  }
}
