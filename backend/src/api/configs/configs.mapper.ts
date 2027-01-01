import type { AppDto, ConfigDto, LegacyEnvDetails } from 'env-service-common'

import type { AppSummary, Config } from '@/api/configs/configs.types'

export const toConfigDto = (config: Config): ConfigDto => ({
  id: config.id,
  name: config.name,
  stringValue: config.stringValue,
  listValue: config.listValue,
  mapValue: config.mapValue,
  isEncrypted: config.isEncrypted,
})

export const toConfigDtos = (configs: Config[]): ConfigDto[] => configs.map(toConfigDto)

export const toAppDtos = (apps: AppSummary[]): AppDto[] => apps.map(({ name, configCount }) => ({ name, configCount }))

// Picks its fields one by one, so that nothing added for /api/v2 leaks into the old response
export const toLegacyEnvDetails = (config: Config): LegacyEnvDetails => ({
  id: config.id,
  name: config.name,
  stringValue: config.stringValue,
  listValue: config.listValue,
  mapValue: config.mapValue,
})
