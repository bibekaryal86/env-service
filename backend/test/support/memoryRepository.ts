import { randomBytes } from 'node:crypto'

import type { AppSummary, Config, ConfigsRepository, ConfigValues } from '@/api/configs/configs.types'

/** Behaves as MongoConfigsRepository does, keeping each app's configurations in a map. */
export class MemoryConfigsRepository implements ConfigsRepository {
  readonly apps = new Map<string, Config[]>()

  seed(appName: string, ...configs: ConfigValues[]): Config[] {
    const created = configs.map((values) => ({ id: randomBytes(12).toString('hex'), ...values }))
    this.apps.set(appName, [...(this.apps.get(appName) ?? []), ...created])
    return created
  }

  async listApps(): Promise<AppSummary[]> {
    return [...this.apps.entries()]
      .map(([name, configs]) => ({ name, configCount: configs.length }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async readAll(appName: string): Promise<Config[]> {
    return [...(this.apps.get(appName) ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  }

  async readOne(appName: string, id: string): Promise<Config | null> {
    return this.apps.get(appName)?.find((c) => c.id === id) ?? null
  }

  async readByName(appName: string, name: string): Promise<Config | null> {
    return this.apps.get(appName)?.find((c) => c.name === name) ?? null
  }

  async create(appName: string, values: ConfigValues): Promise<Config> {
    return this.seed(appName, values)[0]!
  }

  async update(appName: string, id: string, values: ConfigValues): Promise<Config | null> {
    const configs = this.apps.get(appName) ?? []
    const index = configs.findIndex((c) => c.id === id)
    if (index < 0) return null
    configs[index] = { id, ...values }
    return configs[index]
  }

  async delete(appName: string, id: string): Promise<boolean> {
    const configs = this.apps.get(appName) ?? []
    const kept = configs.filter((c) => c.id !== id)
    if (kept.length === configs.length) return false
    this.apps.set(appName, kept)
    return true
  }

  async dropIfEmpty(appName: string): Promise<boolean> {
    if (!this.apps.has(appName) || this.apps.get(appName)!.length > 0) return false
    this.apps.delete(appName)
    return true
  }
}
