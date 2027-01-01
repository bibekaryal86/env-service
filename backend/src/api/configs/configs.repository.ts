import { type Collection, type Db, ObjectId, type WithId } from 'mongodb'

import type { AppSummary, Config, ConfigsRepository, ConfigValues } from '@/api/configs/configs.types'
import { APP_COLLECTION_PREFIX } from '@/config/constants'
import { getDb } from '@/database/mongodb'
import { childLogger } from '@/lib/logger'

const log = childLogger('configs.repository')

/**
 * The documents as the old Spring Boot env-service saved them, with isEncrypted. Spring also wrote a
 * `_class` field, which is not read, and is left out of new documents. Documents without isEncrypted
 * are read as not encrypted.
 */
type ConfigDocument = {
  name: string
  stringValue?: string | null
  listValue?: string[] | null
  mapValue?: Record<string, string> | null
  isEncrypted?: boolean
}

export const toCollectionName = (appName: string) => `${APP_COLLECTION_PREFIX}${appName}`

const toConfig = (doc: WithId<ConfigDocument>): Config => ({
  id: doc._id.toHexString(),
  name: doc.name,
  stringValue: doc.stringValue ?? null,
  listValue: doc.listValue ?? null,
  mapValue: doc.mapValue ?? null,
  isEncrypted: doc.isEncrypted ?? false,
})

const toObjectId = (id: string): ObjectId | null => (ObjectId.isValid(id) ? new ObjectId(id) : null)

const isNamespaceNotFound = (err: unknown) => (err as { codeName?: string }).codeName === 'NamespaceNotFound'

export class MongoConfigsRepository implements ConfigsRepository {
  // collections that already have the unique index on name, in this process
  private readonly indexed = new Set<string>()

  constructor(private readonly db: () => Db = getDb) {}

  private collection(appName: string): Collection<ConfigDocument> {
    return this.db().collection<ConfigDocument>(toCollectionName(appName))
  }

  private async appCollectionNames(): Promise<string[]> {
    const collections = await this.db()
      .listCollections({ name: { $regex: `^${APP_COLLECTION_PREFIX}` }, type: 'collection' }, { nameOnly: true })
      .toArray()
    return collections.map((c) => c.name)
  }

  /** Two configs of one app may not share a name. The service checks first, the index closes the race. */
  private async ensureIndex(appName: string): Promise<void> {
    if (this.indexed.has(appName)) return
    try {
      await this.collection(appName).createIndex({ name: 1 }, { unique: true, name: 'name_unique' })
      this.indexed.add(appName)
    } catch (err) {
      // e.g. old data that already has duplicate names; the check in the service still applies
      log.warn({ err, appName }, 'Could not create the unique index on name')
    }
  }

  async listApps(): Promise<AppSummary[]> {
    const names = await this.appCollectionNames()
    const apps = await Promise.all(
      names.map(async (collectionName) => ({
        name: collectionName.slice(APP_COLLECTION_PREFIX.length),
        configCount: await this.db().collection(collectionName).countDocuments(),
      })),
    )
    return apps.sort((a, b) => a.name.localeCompare(b.name))
  }

  async readAll(appName: string): Promise<Config[]> {
    const docs = await this.collection(appName).find().sort({ name: 1 }).toArray()
    return docs.map(toConfig)
  }

  async readOne(appName: string, id: string): Promise<Config | null> {
    const _id = toObjectId(id)
    if (!_id) return null
    const doc = await this.collection(appName).findOne({ _id })
    return doc ? toConfig(doc) : null
  }

  async readByName(appName: string, name: string): Promise<Config | null> {
    const doc = await this.collection(appName).findOne({ name })
    return doc ? toConfig(doc) : null
  }

  async create(appName: string, values: ConfigValues): Promise<Config> {
    await this.ensureIndex(appName)
    const { insertedId } = await this.collection(appName).insertOne({ ...values })
    return { id: insertedId.toHexString(), ...values }
  }

  async update(appName: string, id: string, values: ConfigValues): Promise<Config | null> {
    const _id = toObjectId(id)
    if (!_id) return null
    await this.ensureIndex(appName)
    const doc = await this.collection(appName).findOneAndUpdate(
      { _id },
      { $set: { ...values } },
      { returnDocument: 'after' },
    )
    return doc ? toConfig(doc) : null
  }

  async delete(appName: string, id: string): Promise<boolean> {
    const _id = toObjectId(id)
    if (!_id) return false
    const { deletedCount } = await this.collection(appName).deleteOne({ _id })
    return deletedCount > 0
  }

  async dropIfEmpty(appName: string): Promise<boolean> {
    if ((await this.collection(appName).countDocuments({}, { limit: 1 })) > 0) return false
    try {
      await this.collection(appName).drop()
      this.indexed.delete(appName)
      return true
    } catch (err) {
      if (isNamespaceNotFound(err)) return false
      throw err
    }
  }
}
