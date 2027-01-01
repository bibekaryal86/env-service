/** A configuration as the service sees it. The repository hides how it is stored. */
export type Config = {
  id: string
  name: string
  stringValue: string | null
  listValue: string[] | null
  mapValue: Record<string, string> | null
  isEncrypted: boolean
}

export type ConfigValues = Omit<Config, 'id'>

export type AppSummary = {
  name: string
  configCount: number
}

export interface ConfigsRepository {
  listApps(): Promise<AppSummary[]>
  readAll(appName: string): Promise<Config[]>
  readOne(appName: string, id: string): Promise<Config | null>
  readByName(appName: string, name: string): Promise<Config | null>
  create(appName: string, values: ConfigValues): Promise<Config>
  update(appName: string, id: string, values: ConfigValues): Promise<Config | null>
  delete(appName: string, id: string): Promise<boolean>
  /** Drops the app's collection if it has no configurations left. Returns whether it was dropped. */
  dropIfEmpty(appName: string): Promise<boolean>
}
