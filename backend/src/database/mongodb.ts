import { type Db, MongoClient } from 'mongodb'

import { env } from '@/config/env'
import { childLogger } from '@/lib/logger'

const log = childLogger('mongodb')

let client: MongoClient | undefined
let database: Db | undefined

export async function connectDb(): Promise<void> {
  if (client) return
  client = new MongoClient(env.mongo.uri, {
    appName: 'env-service',
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10_000,
  })
  await client.connect()
  database = client.db(env.mongo.database)
  await database.command({ ping: 1 })
  log.info({ database: env.mongo.database }, 'Connected to MongoDB')
}

export function getDb(): Db {
  if (!database) throw new Error('MongoDB is not connected, call connectDb() first')
  return database
}

export async function isDbReady(): Promise<boolean> {
  try {
    await getDb().command({ ping: 1 })
    return true
  } catch {
    return false
  }
}

export async function disconnectDb(): Promise<void> {
  await client?.close()
  client = undefined
  database = undefined
  log.info('Disconnected from MongoDB')
}
