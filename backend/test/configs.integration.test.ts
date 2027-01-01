import { permissions } from 'env-service-common'
import type { Express } from 'express'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { MemoryConfigsRepository } from './support/memoryRepository'
import {
  authenticated,
  basicAuthenticated,
  restoreAuthService,
  stubAuthService,
  testAuthTokens,
  tokenWithPermissionNames,
} from './support/security'

import { encryptSecret } from '@/lib/secrets'

const appsUrl = '/api/v2/apps'
const configsUrl = (appName: string) => `${appsUrl}/${appName}/configs`
const MISSING_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa'

const values = (name: string, stringValue: string | null = 'value') => ({
  name,
  stringValue,
  listValue: null,
  mapValue: null,
  isEncrypted: false,
})

describe('v2 apps and configs', () => {
  let app: Express
  let repository: MemoryConfigsRepository
  let allToken: string
  let readToken: string
  let decryptToken: string

  beforeAll(async () => {
    stubAuthService()
    allToken = tokenWithPermissionNames(...Object.values(permissions.configs))
    readToken = tokenWithPermissionNames(permissions.configs.read)
    decryptToken = tokenWithPermissionNames(permissions.configs.read, permissions.configs.decrypt)
  })

  afterAll(() => restoreAuthService())

  beforeEach(async () => {
    repository = new MemoryConfigsRepository()
    const { createApp } = await import('../src/app')
    app = await createApp({ repository })
  })

  const api = (token = allToken) => authenticated(app, token)

  describe('authentication and permissions', () => {
    it('needs a bearer token', async () => {
      const res = await request(app).get(appsUrl).expect(401)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('Missing or malformed bearer token')
    })

    it('does not take the basic auth of the apps that read their configuration', async () => {
      await basicAuthenticated(app).get(appsUrl).expect(401)
    })

    it('answers 401 when the auth service rejects the token, and 503 when it is down', async () => {
      await api(testAuthTokens.invalid).get(appsUrl).expect(401)
      await api(testAuthTokens.authDown).get(appsUrl).expect(503)
    })

    it('needs the permission for each action', async () => {
      const [config] = repository.seed('authsvc', values('one'))
      await api(testAuthTokens.denied).get(appsUrl).expect(403)
      await api(testAuthTokens.denied).get(configsUrl('authsvc')).expect(403)
      await api(readToken).post(configsUrl('authsvc')).send(values('two')).expect(403)
      await api(readToken)
        .put(`${configsUrl('authsvc')}/${config!.id}`)
        .send(values('one'))
        .expect(403)
      await api(readToken)
        .delete(`${configsUrl('authsvc')}/${config!.id}`)
        .expect(403)
    })
  })

  describe('read', () => {
    it('lists the apps with how many configurations each has', async () => {
      repository.seed('zeta', values('one'))
      repository.seed('authsvc', values('one'), values('two'))

      const res = await api(readToken).get(appsUrl).expect(200)
      expect(res.body.data).toEqual([
        { name: 'authsvc', configCount: 2 },
        { name: 'zeta', configCount: 1 },
      ])
    })

    it('lists the configurations of an app, sorted by name', async () => {
      repository.seed(
        'authsvc',
        values('b'),
        { name: 'a', stringValue: null, listValue: ['x', 'y'], mapValue: null, isEncrypted: true },
        { name: 'c', stringValue: null, listValue: null, mapValue: { k: 'v' }, isEncrypted: false },
      )

      const res = await api(readToken).get(configsUrl('authsvc')).expect(200)
      expect(res.body.data.map((c: { name: string }) => c.name)).toEqual(['a', 'b', 'c'])
      expect(res.body.data[0]).toEqual({
        id: expect.any(String),
        name: 'a',
        stringValue: null,
        listValue: ['x', 'y'],
        mapValue: null,
        isEncrypted: true,
      })
    })

    it('returns no configurations for an app that has none', async () => {
      const res = await api(readToken).get(configsUrl('unknown-app')).expect(200)
      expect(res.body.data).toEqual([])
    })

    it('returns encrypted values as stored, and decrypted when asked', async () => {
      repository.seed(
        'authsvc',
        { ...values('pwd', encryptSecret('p@ssw0rd')), isEncrypted: true },
        { ...values('urls', null), mapValue: { sandbox: encryptSecret('http://x') }, isEncrypted: true },
        values('plain', 'enc-looking but plain'),
      )

      const stored = await api(readToken).get(configsUrl('authsvc')).expect(200)
      expect(stored.body.data.map((c: { stringValue: string | null }) => c.stringValue)).toEqual([
        'enc-looking but plain',
        encryptSecret('p@ssw0rd'),
        null,
      ])

      const decrypted = await api(decryptToken)
        .get(`${configsUrl('authsvc')}?decrypted=true`)
        .expect(200)
      expect(decrypted.body.data).toMatchObject([
        { name: 'plain', stringValue: 'enc-looking but plain', isEncrypted: false },
        { name: 'pwd', stringValue: 'p@ssw0rd', isEncrypted: true },
        { name: 'urls', mapValue: { sandbox: 'http://x' }, isEncrypted: true },
      ])
    })

    it('needs ENVSVC_CONFIG_DECRYPT, as well as ENVSVC_CONFIG_READ, to decrypt', async () => {
      repository.seed('authsvc', { ...values('pwd', encryptSecret('p@ssw0rd')), isEncrypted: true })
      await api(readToken)
        .get(`${configsUrl('authsvc')}?decrypted=true`)
        .expect(403)
      await api(readToken)
        .get(`${configsUrl('authsvc')}?decrypted=false`)
        .expect(200)
      await api(tokenWithPermissionNames(permissions.configs.decrypt))
        .get(`${configsUrl('authsvc')}?decrypted=true`)
        .expect(403)
      await api(decryptToken)
        .get(`${configsUrl('authsvc')}?decrypted=true`)
        .expect(200)
    })

    it('answers 500 when a value cannot be decrypted, which is logged with the name of its configuration', async () => {
      repository.seed('authsvc', { ...values('pwd', 'not encrypted at all'), isEncrypted: true })
      await api(decryptToken)
        .get(`${configsUrl('authsvc')}?decrypted=true`)
        .expect(500)
      // the stored values can still be read
      await api(readToken).get(configsUrl('authsvc')).expect(200)
    })

    it('refuses a decrypted that is not true or false', async () => {
      await api(decryptToken)
        .get(`${configsUrl('authsvc')}?decrypted=maybe`)
        .expect(400)
    })

    it('refuses an app name that could not be a collection', async () => {
      const res = await api(readToken).get(configsUrl('bad.name')).expect(400)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('letters, numbers, hyphens and underscores')
    })
  })

  describe('create', () => {
    it('creates a configuration, and the app with it', async () => {
      const res = await api()
        .post(configsUrl('new-app'))
        .send({ name: '  DB_URL ', stringValue: 'postgres://x' })
        .expect(200)

      expect(res.body.data[0]).toEqual({
        id: expect.any(String),
        name: 'DB_URL',
        stringValue: 'postgres://x',
        listValue: null,
        mapValue: null,
        isEncrypted: false,
      })
      expect(res.body.metadata.responseCrudInfo.insertedRowsCount).toBe(1)
      expect(await repository.listApps()).toEqual([{ name: 'new-app', configCount: 1 }])
    })

    it('encrypts the values of an encrypted configuration before saving it, but not map keys', async () => {
      const res = await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'DB_PWD', stringValue: 'p@ssw0rd', isEncrypted: true })
        .expect(200)
      expect(res.body.data[0]).toMatchObject({ stringValue: encryptSecret('p@ssw0rd'), isEncrypted: true })
      expect(await repository.readByName('authsvc', 'DB_PWD')).toMatchObject({
        stringValue: encryptSecret('p@ssw0rd'),
        isEncrypted: true,
      })

      await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'tokens', listValue: ['a', 'b'], isEncrypted: true })
        .expect(200)
      await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'urls', mapValue: { sandbox: 'http://x' }, isEncrypted: true })
        .expect(200)
      expect(await repository.readByName('authsvc', 'tokens')).toMatchObject({
        listValue: [encryptSecret('a'), encryptSecret('b')],
      })
      expect(await repository.readByName('authsvc', 'urls')).toMatchObject({
        mapValue: { sandbox: encryptSecret('http://x') },
      })
    })

    it('saves the values of a configuration that is not encrypted as sent', async () => {
      await api().post(configsUrl('authsvc')).send({ name: 'plain', stringValue: 'p@ssw0rd' }).expect(200)
      expect(await repository.readByName('authsvc', 'plain')).toMatchObject({ stringValue: 'p@ssw0rd' })
    })

    it('refuses an isEncrypted that is not true or false', async () => {
      const res = await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'DB_PWD', stringValue: 'x', isEncrypted: 'yes' })
        .expect(400)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('expected boolean')
    })

    it('stores empty values as null', async () => {
      const res = await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'urls', stringValue: '', listValue: [], mapValue: { sandbox: 'http://localhost' } })
        .expect(200)

      expect(res.body.data[0]).toMatchObject({
        stringValue: null,
        listValue: null,
        mapValue: { sandbox: 'http://localhost' },
      })
    })

    it('needs a name and a value', async () => {
      await api().post(configsUrl('authsvc')).send({ stringValue: 'x' }).expect(400)
      const res = await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'x', stringValue: '  ', listValue: [] })
        .expect(400)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('One of stringValue, listValue or mapValue')
    })

    it('refuses map keys that MongoDB cannot store', async () => {
      const res = await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'x', mapValue: { 'a.b': 'c' } })
        .expect(400)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('Map keys must not')
      await api()
        .post(configsUrl('authsvc'))
        .send({ name: 'x', mapValue: { $a: 'c' } })
        .expect(400)
    })

    it('refuses a name the app already has', async () => {
      repository.seed('authsvc', values('DB_URL'))
      const res = await api().post(configsUrl('authsvc')).send(values('DB_URL')).expect(409)
      expect(res.body.metadata.responseStatusInfo.errMsg).toContain('already exists')
    })

    it('allows the same name in another app', async () => {
      repository.seed('authsvc', values('DB_URL'))
      await api().post(configsUrl('gateway')).send(values('DB_URL')).expect(200)
    })
  })

  describe('update', () => {
    it('replaces the whole configuration, the value type and name included', async () => {
      const [config] = repository.seed('authsvc', values('old'))

      const res = await api()
        .put(`${configsUrl('authsvc')}/${config!.id}`)
        .send({ name: 'new', listValue: ['a', 'b'] })
        .expect(200)

      expect(res.body.data[0]).toEqual({
        id: config!.id,
        name: 'new',
        stringValue: null,
        listValue: ['a', 'b'],
        mapValue: null,
        isEncrypted: false,
      })
      expect(res.body.metadata.responseCrudInfo.updatedRowsCount).toBe(1)
    })

    it('encrypts again on update, and saves plain values once isEncrypted is cleared or left out', async () => {
      const [config] = repository.seed('authsvc', values('pwd'))
      const url = `${configsUrl('authsvc')}/${config!.id}`

      const set = await api().put(url).send({ name: 'pwd', stringValue: 'new', isEncrypted: true }).expect(200)
      expect(set.body.data[0]).toMatchObject({ stringValue: encryptSecret('new'), isEncrypted: true })

      const cleared = await api().put(url).send({ name: 'pwd', stringValue: 'new' }).expect(200)
      expect(cleared.body.data[0]).toMatchObject({ stringValue: 'new', isEncrypted: false })
    })

    it('keeps the name when it is not changed', async () => {
      const [config] = repository.seed('authsvc', values('same'))
      await api()
        .put(`${configsUrl('authsvc')}/${config!.id}`)
        .send(values('same', 'changed'))
        .expect(200)
      expect((await repository.readOne('authsvc', config!.id))?.stringValue).toBe('changed')
    })

    it('refuses a name used by another configuration of the app', async () => {
      const [first] = repository.seed('authsvc', values('first'), values('second'))
      await api()
        .put(`${configsUrl('authsvc')}/${first!.id}`)
        .send(values('second'))
        .expect(409)
    })

    it('answers 404 for a configuration that does not exist, and 400 for an id that cannot exist', async () => {
      await api()
        .put(`${configsUrl('authsvc')}/${MISSING_ID}`)
        .send(values('x'))
        .expect(404)
      await api()
        .put(`${configsUrl('authsvc')}/not-an-id`)
        .send(values('x'))
        .expect(400)
    })
  })

  describe('delete', () => {
    it('deletes a configuration', async () => {
      const [first] = repository.seed('authsvc', values('first'), values('second'))
      const res = await api()
        .delete(`${configsUrl('authsvc')}/${first!.id}`)
        .expect(200)

      expect(res.body.metadata.responseCrudInfo.deletedRowsCount).toBe(1)
      expect((await repository.readAll('authsvc')).map((c) => c.name)).toEqual(['second'])
    })

    it('removes the app with its last configuration', async () => {
      const [only] = repository.seed('authsvc', values('only'))
      await api()
        .delete(`${configsUrl('authsvc')}/${only!.id}`)
        .expect(200)
      expect(await repository.listApps()).toEqual([])
    })

    it('answers 404 for a configuration that does not exist', async () => {
      await api()
        .delete(`${configsUrl('authsvc')}/${MISSING_ID}`)
        .expect(404)
    })
  })

  it('answers unknown routes with the error envelope', async () => {
    const res = await api().get('/api/v2/nothing-here').expect(404)
    expect(res.body).toMatchObject({ data: [], metadata: { responseStatusInfo: { errMsg: expect.any(String) } } })
  })

  it('answers the ping without authentication', async () => {
    const res = await request(app).get('/api/v1/tests/ping').expect(200)
    expect(res.body).toMatchObject({ ping: 'successful', isDbReady: false })
  })
})
