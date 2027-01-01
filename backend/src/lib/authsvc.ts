import { createHash } from 'node:crypto'

import { type AuthToken, AuthTokenSchema } from 'env-service-common'

import { env } from '@/config/env'
import { AppError, ForbiddenError, UnauthorizedError } from '@/errors'
import { logger } from '@/lib/logger'
import { createAxiosClient, ExternalApiError } from '@/utils/axios'

const unavailable = () => new AppError(503, 'AUTH_UNAVAILABLE', 'Authentication service unavailable')

const authApi = createAxiosClient({
  baseURL: env.auth.apiBaseUrl,
  serviceName: 'authsvc',
  timeoutMs: 3000,
})

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export async function validateToken(token: string): Promise<AuthToken> {
  const operation = 'validateToken'
  let body: unknown

  try {
    body = await authApi.get<unknown>(`/v1/sso/${env.auth.appId}/validate/token`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch (err) {
    if (err instanceof ExternalApiError) {
      switch (err.status) {
        case 401:
          throw new UnauthorizedError('Invalid or expired token...')
        case 403:
          throw new ForbiddenError('Token not valid for this platform...')
      }

      if (err.status !== undefined) {
        logger.error({ status: err.status, operation }, 'Auth service request error...')
        throw unavailable()
      }
    }

    logger.error({ err, operation }, 'Auth service unreachable...')
    throw unavailable()
  }

  const parsed = AuthTokenSchema.safeParse(body)
  if (!parsed.success) {
    logger.error({ issues: parsed.error.issues, operation }, `Unexpected ${operation} response shape...`)
    throw unavailable()
  }

  return parsed.data
}
