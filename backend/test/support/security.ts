import type { AuthToken } from 'env-service-common'
import type { Express } from 'express'
import nock from 'nock'
import request from 'supertest'

import { env } from '@/config/env'

// Header and payload are fixed (exp far in the future). The third segment identifies the test user.
// The subject must match [\w-]+ (no dots), because requireAuth only accepts that JWT shape.
const makeToken = (subject: string) => `eyJhbGciOiJub25lIn0.eyJleHAiOjQxMDAwMDAwMDB9.${subject}`

export const testAuthTokens = {
  denied: makeToken('denied-token'), // valid token, no permissions at all
  invalid: makeToken('invalid-token'), // auth service answers 401
  authDown: makeToken('down-token'), // auth service answers 500
}

const authBody = (permissionNames: readonly string[]): AuthToken => ({
  platform: { id: 1, platformName: 'test' },
  profile: { id: 1, email: 'config-admin@example.test' },
  roles: [{ id: 1, roleName: 'config-admin' }],
  permissions: permissionNames.map((permissionName, i) => ({ id: i + 1, permissionName })),
  isSuperUser: false,
})

let authScope: nock.Scope | undefined

const validate = (token: string) => {
  if (!authScope) throw new Error('Call stubAuthService() first')
  return authScope.get(/\/validate\/token$/).matchHeader('authorization', `Bearer ${token}`)
}

/** A user holding exactly these permission names. Call after stubAuthService(). */
export function tokenWithPermissionNames(...permissionNames: string[]) {
  const token = makeToken(`names-${permissionNames.join('-')}`)
  validate(token).reply(200, authBody(permissionNames))
  return token
}

/**
 * Replaces the auth service at the HTTP layer. Outbound calls to anything except localhost (supertest) fail loudly.
 */
export function stubAuthService() {
  nock.cleanAll()
  nock.disableNetConnect()
  nock.enableNetConnect(/(127\.0\.0\.1|localhost)/)

  authScope = nock(new URL(env.auth.apiBaseUrl).origin).persist()

  validate(testAuthTokens.invalid).reply(401, {})
  validate(testAuthTokens.authDown).reply(500, {})
  validate(testAuthTokens.denied).reply(200, authBody([]))
}

export function restoreAuthService() {
  nock.cleanAll()
  nock.enableNetConnect()
  authScope = undefined
}

export function authenticated(app: Express, token: string) {
  const authorization = `Bearer ${token}`
  return {
    get: (url: string) => request(app).get(url).set('Authorization', authorization),
    post: (url: string) => request(app).post(url).set('Authorization', authorization),
    put: (url: string) => request(app).put(url).set('Authorization', authorization),
    delete: (url: string) => request(app).delete(url).set('Authorization', authorization),
  }
}

export function basicAuthenticated(app: Express, user = env.basicAuth.user, password = env.basicAuth.password) {
  const authorization = `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`
  return {
    get: (url: string) => request(app).get(url).set('Authorization', authorization),
    post: (url: string) => request(app).post(url).set('Authorization', authorization),
    put: (url: string) => request(app).put(url).set('Authorization', authorization),
    delete: (url: string) => request(app).delete(url).set('Authorization', authorization),
  }
}
