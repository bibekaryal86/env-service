import { type Db, ObjectId } from 'mongodb'
import { describe, expect, it } from 'vitest'

import { MongoConfigsRepository } from '@/api/configs/configs.repository'

/** Just enough of a collection to see what the repository writes to MongoDB and how it reads it back. */
const stubDb = (stored: Record<string, unknown>[]) => {
  const writes: unknown[] = []
  const collection = {
    createIndex: async () => 'name_unique',
    insertOne: async (doc: unknown) => {
      writes.push(doc)
      return { insertedId: new ObjectId() }
    },
    findOneAndUpdate: async (_filter: unknown, update: { $set: Record<string, unknown> }) => {
      writes.push(update.$set)
      return { _id: new ObjectId(), ...update.$set }
    },
    find: () => ({ sort: () => ({ toArray: async () => stored }) }),
  }
  const db = { collection: () => collection } as unknown as Db
  return { db: () => db, writes }
}

const values = { name: 'pwd', stringValue: 'x', listValue: null, mapValue: null }

describe('MongoConfigsRepository and isEncrypted', () => {
  it('writes isEncrypted as isEncrypted, as the documents already have it', async () => {
    const { db, writes } = stubDb([])
    const repository = new MongoConfigsRepository(db)

    await repository.create('authsvc', { ...values, isEncrypted: true })
    await repository.update('authsvc', new ObjectId().toHexString(), { ...values, isEncrypted: false })

    expect(writes).toEqual([
      { ...values, isEncrypted: true },
      { ...values, isEncrypted: false },
    ])
  })

  it('reads isEncrypted, and a document without it as not encrypted', async () => {
    const { db } = stubDb([
      { _id: new ObjectId(), name: 'new', stringValue: 'x', isEncrypted: true },
      { _id: new ObjectId(), name: 'old', stringValue: 'y', _class: 'env.service.app.model.EnvDetails' },
    ])

    const configs = await new MongoConfigsRepository(db).readAll('authsvc')
    expect(configs.map(({ name, isEncrypted }) => ({ name, isEncrypted }))).toEqual([
      { name: 'new', isEncrypted: true },
      { name: 'old', isEncrypted: false },
    ])
  })
})
