import { createHash, timingSafeEqual } from 'node:crypto'

import type { AuthToken } from 'env-service-common'
import type { RequestHandler } from 'express'

import { env } from '@/config/env'
import { UnauthorizedError } from '@/errors'
import { hashToken, validateToken } from '@/lib/authsvc'
import { checkPermission } from '@/lib/permission'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthToken
    }
  }
}

const MAX_ENTRIES = 5000
const cache = new Map<string, { auth: AuthToken; expiresAt: number }>()

function jwtExpMs(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString())
    return typeof payload.exp === 'number' ? payload.exp * 1000 : Infinity
  } catch {
    return Infinity
  }
}

const digest = (s: string) => createHash('sha256').update(s).digest()
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

const extractBearer = (header: string | undefined) => header?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1]

function extractBasic(header: string | undefined): { user: string; pass: string } | null {
  const encoded = header?.match(/^Basic ([A-Za-z0-9+/=]+)$/i)?.[1]
  if (!encoded) return null
  const decoded = Buffer.from(encoded, 'base64').toString('utf8')
  const i = decoded.indexOf(':')
  return i < 0 ? null : { user: decoded.slice(0, i), pass: decoded.slice(i + 1) }
}

/** For people signed in to the frontend: the auth service validates the token and gives its permissions. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = extractBearer(req.headers.authorization)
  if (!token) {
    res.setHeader('WWW-Authenticate', 'Bearer')
    throw new UnauthorizedError('Missing or malformed bearer token')
  }

  const key = hashToken(token)
  const hit = cache.get(key)
  if (hit && Date.now() <= hit.expiresAt) {
    req.auth = hit.auth
    return next()
  }
  cache.delete(key)

  const authToken = await validateToken(token)

  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  cache.set(key, { auth: authToken, expiresAt: Math.min(Date.now() + env.auth.cacheTtlMs, jwtExpMs(token)) })

  req.auth = authToken
  next()
}

/** For the apps that read their configuration, as with the old env-service. */
export const requireBasicAuth: RequestHandler = (req, res, next) => {
  const { user, password } = env.basicAuth
  const basic = extractBasic(req.header('authorization'))

  // both are compared every time, so that the time taken tells nothing
  const checks = [basic !== null && same(basic.user, user), basic !== null && same(basic.pass, password)]

  if (!checks.every(Boolean)) {
    res.setHeader('WWW-Authenticate', 'Basic realm="envsvc"')
    throw new UnauthorizedError()
  }
  next()
}

export const requirePermission =
  (...required: string[]): RequestHandler =>
  (req, _res, next) => {
    checkPermission(req, true, ...required)
    next()
  }
