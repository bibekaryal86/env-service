import { randomUUID } from 'node:crypto'
import http from 'node:http'
import https from 'node:https'

import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios'
import axiosRetry from 'axios-retry'

import { childLogger } from '@/lib/logger'

const log = childLogger('axios')

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    metadata?: { start: number; logged?: boolean }
  }
}

type AxiosClientOptions = {
  baseURL: string
  serviceName: string
  timeoutMs?: number
  retries?: number
  maxRetryDelayMs?: number
  headers?: Record<string, string>
}

export class ExternalApiError extends Error {
  constructor(
    public readonly service: string,
    public readonly status: number | undefined,
    public readonly code: string | undefined,
    public readonly url: string | undefined,
    public readonly details: unknown,
  ) {
    super(`[${service}] ${status ?? code ?? 'UNKNOWN'} ${url ?? ''}`.trim())
    this.name = 'ExternalApiError'
  }
}

const httpAgent = new http.Agent({ keepAlive: true })
const httpsAgent = new https.Agent({ keepAlive: true })

const IDEMPOTENT_METHODS = new Set(['get', 'head', 'options', 'put', 'delete'])

function parseRetryAfterMs(value: unknown): number | undefined {
  if (typeof value !== 'string' || value === '') return undefined
  const sec = Number(value)
  if (Number.isFinite(sec)) return Math.max(0, sec * 1000)
  const date = Date.parse(value)
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now())
}

export function createAxiosClient(opts: AxiosClientOptions) {
  const { baseURL, serviceName, timeoutMs = 15_000, retries = 2, maxRetryDelayMs = 10_000, headers } = opts

  const client: AxiosInstance = axios.create({
    baseURL,
    timeout: timeoutMs,
    httpAgent,
    httpsAgent,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
  })

  axiosRetry(client, {
    retries,
    shouldResetTimeout: true,
    retryDelay: (retryCount, error) => {
      const retryAfterMs = parseRetryAfterMs(error.response?.headers?.['retry-after'])
      if (retryAfterMs !== undefined) return Math.min(retryAfterMs, maxRetryDelayMs)
      const exp = axiosRetry.exponentialDelay(retryCount)
      const jitter = Math.random() * 200
      return Math.min(exp + jitter, maxRetryDelayMs)
    },
    retryCondition: (error) => {
      if (error.code === 'ERR_CANCELED') return false

      const status = error.response?.status
      if (status === 429) return true
      const method = (error.config?.method ?? 'get').toLowerCase()
      if (!IDEMPOTENT_METHODS.has(method)) return false

      if (!status) return true
      return status === 408 || status >= 500
    },
    onRetry: (count, error, config) => {
      log.warn(
        { service: serviceName, attempt: count, url: config.url, status: error.response?.status },
        `Retrying ${serviceName} request`,
      )
    },
  })

  client.interceptors.request.use((config) => {
    config.metadata = { start: Date.now() }
    config.headers.set('x-request-id', randomUUID())
    return config
  })

  client.interceptors.response.use(
    (res) => {
      const meta = res.config.metadata
      if (meta && !meta.logged) {
        meta.logged = true
        log.info(
          { service: serviceName, url: res.config.url, status: res.status, durationMs: Date.now() - meta.start },
          'External call ok',
        )
      }
      return res
    },
    (error: unknown) => {
      if (error instanceof ExternalApiError) throw error
      if (!axios.isAxiosError(error)) throw error

      const config = error.config
      const ms = config?.metadata ? Date.now() - config.metadata.start : undefined
      const status = error.response?.status

      log.error(
        { service: serviceName, url: config?.url, status, code: error.code, durationMs: ms },
        'External call failed',
      )

      throw new ExternalApiError(serviceName, status, error.code, config?.url, error.response?.data ?? error.message)
    },
  )

  return {
    client,
    get: <T>(url: string, config?: AxiosRequestConfig) => client.get<T>(url, config).then((r) => r.data),
    post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      client.post<T>(url, data, config).then((r) => r.data),
    put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      client.put<T>(url, data, config).then((r) => r.data),
    patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
      client.patch<T>(url, data, config).then((r) => r.data),
    delete: <T>(url: string, config?: AxiosRequestConfig) => client.delete<T>(url, config).then((r) => r.data),
  }
}
