import pinoHttp from 'pino-http'

import { env } from '@/config/env'
import { logger } from '@/lib/logger'
import { getMemoryUsageMB } from '@/utils/common'

function xHeadersOnly(headers: Record<string, never>) {
  return Object.fromEntries(Object.entries(headers || {}).filter(([k]) => k.toLowerCase().startsWith('x-')))
}

const MAX_BODY = 2000
// Configuration values are often secrets, so bodies are only logged when asked for, and never in production
function xBodyOnly(obj: unknown) {
  const isLogBody = env.log.body && env.isSandbox
  if (!isLogBody) return '[SKIPPED]'
  const str = JSON.stringify(obj)
  return str.length > MAX_BODY ? { _truncated: str.slice(0, MAX_BODY) + '... [TRUNCATED]' } : obj
}

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req) => req.id as string,
  autoLogging: {
    ignore: (req) => req.url === '/api/v1/tests/ping',
  },

  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error'
    if (res.statusCode >= 400) return 'warn'
    return 'info'
  },

  customProps: () => ({ memoryUsageMB: getMemoryUsageMB() }),

  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      query: req.query,
      xHeaders: xHeadersOnly(req.headers),
      xBody: xBodyOnly(req.raw.body || '{}'),
    }),
    res: (res) => ({
      statusCode: res.statusCode,
      xHeaders: xHeadersOnly(res.getHeaders?.() || res.headers || {}),
      xBody: xBodyOnly(res.raw.locals.responseBody || '{}'),
    }),
  },
})
