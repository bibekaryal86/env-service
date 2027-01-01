import type { Express } from 'express'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'

import { MemoryConfigsRepository } from './support/memoryRepository'
import { authenticated, basicAuthenticated } from './support/security'

import { encryptSecret } from '@/lib/secrets'

/** The one endpoint kept from the old Spring Boot env-service, which other apps still call. */
describe('v1, the read endpoint of the old env-service', () => {
  let app: Express
  let repository: MemoryConfigsRepository

  beforeEach(async () => {
    repository = new MemoryConfigsRepository()
    const { createApp } = await import('../src/app')
    app = await createApp({ repository })
  })

  const api = () => basicAuthenticated(app)

  describe('authentication', () => {
    it('needs basic auth', async () => {
      const res = await request(app).get('/api/v1/authsvc').expect(401)
      expect(res.body).toEqual({ envDetails: null, errMsg: expect.stringContaining('Authentication required') })
      expect(res.headers['www-authenticate']).toContain('Basic')
    })

    it('refuses wrong credentials', async () => {
      await basicAuthenticated(app, 'consumer-user', 'wrong').get('/api/v1/authsvc').expect(401)
      await basicAuthenticated(app, 'someone', 'consumer-password').get('/api/v1/authsvc').expect(401)
    })

    it('does not take a bearer token', async () => {
      await authenticated(app, 'eyJhbGciOiJub25lIn0.eyJleHAiOjQxMDAwMDAwMDB9.x').get('/api/v1/authsvc').expect(401)
    })
  })

  it('reads the configurations of an app as { envDetails, errMsg }', async () => {
    repository.seed('authsvc', {
      name: 'baseUrlForLinkInEmail',
      stringValue: null,
      listValue: null,
      mapValue: { sandbox: 'http://localhost:8000/authsvc', production: 'https://example.test/authsvc' },
      isEncrypted: true,
    })

    const res = await api().get('/api/v1/authsvc').expect(200)
    expect(res.body).toEqual({
      envDetails: [
        {
          id: expect.any(String),
          name: 'baseUrlForLinkInEmail',
          stringValue: null,
          listValue: null,
          mapValue: { sandbox: 'http://localhost:8000/authsvc', production: 'https://example.test/authsvc' },
        },
      ],
      errMsg: null,
    })
  })

  it('returns encrypted values as stored, for the apps to decrypt, and leaves isEncrypted out', async () => {
    const stringValue = encryptSecret('p@ssw0rd')
    repository.seed('authsvc', { name: 'pwd', stringValue, listValue: null, mapValue: null, isEncrypted: true })
    const res = await api().get('/api/v1/authsvc').expect(200)
    expect(res.body.envDetails[0]).toMatchObject({ name: 'pwd', stringValue })
    expect(res.body.envDetails[0]).not.toHaveProperty('isEncrypted')
  })

  it('reads an empty list for an app with no configurations', async () => {
    const res = await api().get('/api/v1/unknown').expect(200)
    expect(res.body).toEqual({ envDetails: [], errMsg: null })
  })

  it('serves nothing else: changes go through /api/v2', async () => {
    const [config] = repository.seed('authsvc', {
      name: 'flag',
      stringValue: 'true',
      listValue: null,
      mapValue: null,
      isEncrypted: false,
    })
    const body = { name: 'flag', stringValue: 'false' }

    for (const res of [
      await api().delete('/api/v1/appNames'),
      await api().post('/api/v1/authsvc').send(body),
      await api().put(`/api/v1/authsvc/${config!.id}`).send(body),
      await api().delete('/api/v1/authsvc/flag'),
    ]) {
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ envDetails: null, errMsg: expect.stringContaining('not found') })
    }
    expect(await repository.readAll('authsvc')).toEqual([config])
  })

  it('reads /api/v1/appNames as an app of that name, no longer as the list of apps', async () => {
    repository.seed('authsvc', {
      name: 'flag',
      stringValue: 'true',
      listValue: null,
      mapValue: null,
      isEncrypted: false,
    })
    const res = await api().get('/api/v1/appNames').expect(200)
    expect(res.body).toEqual({ envDetails: [], errMsg: null })
  })
})
