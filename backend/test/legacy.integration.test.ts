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

  describe('the other routes of the old env-service', () => {
    const seedFlag = () =>
      repository.seed('authsvc', {
        name: 'flag',
        stringValue: 'true',
        listValue: null,
        mapValue: null,
        isEncrypted: false,
      })[0]!
    const body = { name: 'flag', stringValue: 'false' }

    it('answers GET /appNames with 410, pointing to GET /api/v2/apps', async () => {
      seedFlag()
      const res = await api().get('/api/v1/appNames').expect(410)
      expect(res.body).toEqual({
        envDetails: null,
        errMsg: expect.stringContaining('GET /api/v1/appNames was removed: use GET /api/v2/apps'),
      })
      expect(res.headers['link']).toBe('</api/v2/apps>; rel="successor-version"')
    })

    it('matches /appnames in any case', async () => {
      const res = await api().get('/api/v1/appnames').expect(410)
      expect(res.body.errMsg).toContain('use GET /api/v2/apps')
    })

    it('answers the old create, update and delete with 410 and the v2 route, changing nothing', async () => {
      const config = seedFlag()

      const created = await api().post('/api/v1/authsvc').send(body).expect(410)
      expect(created.body.errMsg).toContain('POST /api/v1/authsvc was removed: use POST /api/v2/apps/authsvc/configs')
      expect(created.headers['link']).toBe('</api/v2/apps/authsvc/configs>; rel="successor-version"')

      const updated = await api().put(`/api/v1/authsvc/${config.id}`).send(body).expect(410)
      expect(updated.body.errMsg).toContain(`use PUT /api/v2/apps/authsvc/configs/${config.id}`)
      expect(updated.headers['link']).toBe(`</api/v2/apps/authsvc/configs/${config.id}>; rel="successor-version"`)

      const deleted = await api().delete('/api/v1/authsvc/flag').expect(410)
      expect(deleted.body.errMsg).toContain(
        'use DELETE /api/v2/apps/authsvc/configs/{id}, with the id from GET /api/v2/apps/authsvc/configs',
      )
      expect(deleted.headers['link']).toBeUndefined()

      const dropped = await api().delete('/api/v1/appNames').expect(410)
      expect(dropped.body.errMsg).toContain('an app is now dropped when its last configuration is deleted')
      expect(dropped.headers['link']).toBeUndefined()

      for (const res of [created, updated, deleted, dropped]) expect(res.body.envDetails).toBeNull()
      expect(await repository.readAll('authsvc')).toEqual([config])
    })

    it('still needs basic auth', async () => {
      await request(app).get('/api/v1/appNames').expect(401)
      await request(app).post('/api/v1/authsvc').send(body).expect(401)
    })

    it('answers any other route 404', async () => {
      for (const res of [
        await api().get('/api/v1/authsvc/configs/extra'),
        await api().delete('/api/v1/authsvc/flag/extra'),
      ]) {
        expect(res.status).toBe(404)
        expect(res.body).toEqual({ envDetails: null, errMsg: expect.stringContaining('not found') })
      }
    })
  })
})
