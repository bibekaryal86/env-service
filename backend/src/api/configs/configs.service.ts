import type { ConfigUpsertRequest } from 'env-service-common'

import type { AppSummary, Config, ConfigsRepository, ConfigValues } from '@/api/configs/configs.types'
import { ConflictError, NotFoundError } from '@/errors'
import { childLogger } from '@/lib/logger'
import { decryptSecret, encryptSecret, SecretDecodeError } from '@/lib/secrets'

const log = childLogger('configs.service')

/** Empty values are stored as null, as the old env-service did, so that only the filled in value is seen. */
export const toConfigValues = (request: ConfigUpsertRequest): ConfigValues => {
  const stringValue = request.stringValue ?? null
  const listValue = request.listValue ?? null
  const mapValue = request.mapValue ?? null
  return {
    name: request.name.trim(),
    stringValue: stringValue && stringValue.trim().length > 0 ? stringValue : null,
    listValue: listValue && listValue.length > 0 ? listValue : null,
    mapValue: mapValue && Object.keys(mapValue).length > 0 ? mapValue : null,
    isEncrypted: request.isEncrypted ?? false,
  }
}

/** Applies fn to every value: the text, each list item and each map value. Map keys stay as they are. */
const mapValues = <T extends ConfigValues>(config: T, fn: (value: string) => string): T => ({
  ...config,
  stringValue: config.stringValue === null ? null : fn(config.stringValue),
  listValue: config.listValue?.map(fn) ?? null,
  mapValue: config.mapValue ? Object.fromEntries(Object.entries(config.mapValue).map(([k, v]) => [k, fn(v)])) : null,
})

/** What is saved: the values of an encrypted configuration are encrypted, as the apps that read it expect. */
const toStoredValues = (values: ConfigValues): ConfigValues =>
  values.isEncrypted ? mapValues(values, encryptSecret) : values

const decryptConfig = (config: Config): Config => {
  if (!config.isEncrypted) return config
  try {
    return mapValues(config, decryptSecret)
  } catch (err) {
    if (err instanceof SecretDecodeError) throw new SecretDecodeError(`Secret of ${config.name} could not be decoded`)
    throw err
  }
}

export class ConfigsService {
  constructor(private readonly repo: ConfigsRepository) {}

  listApps(): Promise<AppSummary[]> {
    return this.repo.listApps()
  }

  /** Encrypted values are returned as stored, unless decrypted is asked for. */
  async readConfigs(appName: string, { decrypted = false } = {}): Promise<Config[]> {
    const configs = await this.repo.readAll(appName)
    return decrypted ? configs.map(decryptConfig) : configs
  }

  async createConfig(appName: string, request: ConfigUpsertRequest): Promise<Config> {
    const values = toConfigValues(request)
    if (await this.repo.readByName(appName, values.name)) {
      throw new ConflictError(`A configuration named "${values.name}" already exists for ${appName}`)
    }
    return this.repo.create(appName, toStoredValues(values))
  }

  /** Replaces the whole configuration, the name included. */
  async updateConfig(appName: string, id: string, request: ConfigUpsertRequest): Promise<Config> {
    const values = toConfigValues(request)
    const sameName = await this.repo.readByName(appName, values.name)
    if (sameName && sameName.id !== id) {
      throw new ConflictError(`A configuration named "${values.name}" already exists for ${appName}`)
    }

    const updated = await this.repo.update(appName, id, toStoredValues(values))
    if (!updated) throw new NotFoundError(`Configuration not found with id ${id}`)
    return updated
  }

  async deleteConfig(appName: string, id: string): Promise<void> {
    const deleted = await this.repo.delete(appName, id)
    if (!deleted) throw new NotFoundError(`Configuration not found with id ${id}`)
    await this.dropAppIfEmpty(appName)
  }

  // An app is a collection, so an app with no configurations is not kept
  private async dropAppIfEmpty(appName: string): Promise<void> {
    try {
      if (await this.repo.dropIfEmpty(appName))
        log.info({ appName }, 'Dropped the collection of an app with no configurations')
    } catch (err) {
      // the configuration is deleted, the empty collection is only clutter
      log.warn({ err, appName }, 'Could not drop the collection of an app with no configurations')
    }
  }
}
