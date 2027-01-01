import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import type { Request } from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'

import { env } from '@/config/env'
import { logger } from '@/lib/logger'

const target = new URL(env.auth.apiBaseUrl)

const REQUEST_ID_HEADER = 'x-request-id'
// restricts charset and length; avoids log/header injection
const SAFE_ID = /^[\w.-]{1,100}$/

const requestIds = new WeakMap<IncomingMessage, string>()

function getRequestId(req: IncomingMessage): string {
  let id = requestIds.get(req)
  if (!id) {
    const incoming = req.headers[REQUEST_ID_HEADER]
    const candidate = Array.isArray(incoming) ? incoming[0] : incoming
    id = candidate && SAFE_ID.test(candidate) ? candidate : randomUUID()
    requestIds.set(req, id)
  }
  return id
}

export const authProxy = createProxyMiddleware({
  target: env.auth.apiBaseUrl,
  pathFilter: '/auth/api',
  pathRewrite: { '^/auth/api': '' },
  changeOrigin: true,
  xfwd: true,
  proxyTimeout: 10_000,
  timeout: 10_000,
  on: {
    proxyReq: (proxyReq, req) => {
      const requestId = getRequestId(req)
      proxyReq.setHeader(REQUEST_ID_HEADER, requestId)

      logger.info(
        {
          requestId,
          method: proxyReq.method,
          upstreamUrl: `${target.protocol}//${proxyReq.getHeader('host')}${proxyReq.path}`,
          originalUrl: (req as Request).originalUrl,
          hasCookie: proxyReq.hasHeader('cookie'),
        },
        'Auth proxy: request sent to auth service...',
      )
    },

    proxyRes: (proxyRes, req, res) => {
      const requestId = getRequestId(req)
      proxyRes.headers[REQUEST_ID_HEADER] = requestId
      res.setHeader(REQUEST_ID_HEADER, requestId)

      logger.info(
        {
          requestId,
          status: proxyRes.statusCode,
          originalUrl: (req as Request).originalUrl,
          setCookieCount: proxyRes.headers['set-cookie']?.length ?? 0,
          location: proxyRes.headers.location,
        },
        'Auth proxy: response from auth service...',
      )
    },

    error: (err, req, res) => {
      const requestId = getRequestId(req)
      logger.error({ err, requestId }, 'Auth proxy error')
      const r = res as ServerResponse
      if (!r.headersSent) {
        r.writeHead(502, { 'Content-Type': 'application/json', [REQUEST_ID_HEADER]: requestId })
      }
      r.end(JSON.stringify({ message: 'Auth service unavailable...', requestId }))
    },
  },
})
