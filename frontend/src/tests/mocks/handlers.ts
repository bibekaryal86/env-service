import type { ConfigDto, ConfigUpsertRequest } from 'env-service-common'
import { HttpResponse, http } from 'msw'

import { api } from './urls'

type Envelope<T> = {
  data: T[]
  metadata: {
    responseStatusInfo: { errMsg: string }
    responseCrudInfo: {
      insertedRowsCount: number
      updatedRowsCount: number
      deletedRowsCount: number
      restoredRowsCount: number
    }
    responsePageInfo: { totalItems: number; totalPages: number; pageNumber: number; perPage: number }
  }
}

const envelope = <T>(data: T[], errMsg = ''): Envelope<T> => ({
  data,
  metadata: {
    responseStatusInfo: { errMsg },
    responseCrudInfo: { insertedRowsCount: 0, updatedRowsCount: 0, deletedRowsCount: 0, restoredRowsCount: 0 },
    responsePageInfo: { totalItems: 0, totalPages: 0, pageNumber: 0, perPage: 0 },
  },
})

let nextId = 1
const newId = () => (nextId++).toString(16).padStart(24, '0')

/** What the fake API holds. Reset in beforeEach with resetFakeApi(). */
export const fakeApi = {
  apps: new Map<string, ConfigDto[]>(),
}

export const fakeConfig = (name: string, values: Partial<Omit<ConfigDto, 'id' | 'name'>> = {}): ConfigDto => ({
  id: newId(),
  name,
  stringValue: null,
  listValue: null,
  mapValue: null,
  isEncrypted: false,
  ...values,
})

/** Stands in for the backend's AES: what the fake API stores for an encrypted value. */
export const fakeEncrypt = (value: string) => `enc:${value}`
const fakeDecrypt = (value: string) => value.replace(/^enc:/, '')

const mapValues = (config: ConfigDto, fn: (value: string) => string): ConfigDto => ({
  ...config,
  stringValue: config.stringValue === null ? null : fn(config.stringValue),
  listValue: config.listValue?.map(fn) ?? null,
  mapValue: config.mapValue ? Object.fromEntries(Object.entries(config.mapValue).map(([k, v]) => [k, fn(v)])) : null,
})

export const resetFakeApi = (apps: Record<string, ConfigDto[]> = {}) => {
  fakeApi.apps = new Map(Object.entries(apps).map(([name, configs]) => [name, [...configs]]))
}

const toConfig = (id: string, request: ConfigUpsertRequest): ConfigDto => {
  const config = toPlainConfig(id, request)
  return config.isEncrypted ? mapValues(config, fakeEncrypt) : config
}

const toPlainConfig = (id: string, request: ConfigUpsertRequest): ConfigDto => ({
  id,
  name: request.name,
  stringValue: request.stringValue || null,
  listValue: request.listValue?.length ? request.listValue : null,
  mapValue: request.mapValue && Object.keys(request.mapValue).length ? request.mapValue : null,
  isEncrypted: request.isEncrypted ?? false,
})

const conflict = (name: string) =>
  HttpResponse.json(envelope([], `A configuration named "${name}" already exists`), { status: 409 })

export const handlers = [
  http.get(api('/v2/apps'), () =>
    HttpResponse.json(
      envelope(
        [...fakeApi.apps.entries()]
          .map(([name, configs]) => ({ name, configCount: configs.length }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    ),
  ),

  http.get(api('/v2/apps/:appName/configs'), ({ params, request }) => {
    const decrypted = new URL(request.url).searchParams.get('decrypted') === 'true'
    const configs = (fakeApi.apps.get(params.appName as string) ?? []).map((c) =>
      decrypted && c.isEncrypted ? mapValues(c, fakeDecrypt) : c,
    )
    return HttpResponse.json(envelope(configs.sort((a, b) => a.name.localeCompare(b.name))))
  }),

  http.post(api('/v2/apps/:appName/configs'), async ({ params, request }) => {
    const appName = params.appName as string
    const body = (await request.json()) as ConfigUpsertRequest
    const configs = fakeApi.apps.get(appName) ?? []
    if (configs.some((c) => c.name === body.name)) return conflict(body.name)
    const config = toConfig(newId(), body)
    fakeApi.apps.set(appName, [...configs, config])
    return HttpResponse.json(envelope([config]))
  }),

  http.put(api('/v2/apps/:appName/configs/:id'), async ({ params, request }) => {
    const appName = params.appName as string
    const body = (await request.json()) as ConfigUpsertRequest
    const configs = fakeApi.apps.get(appName) ?? []
    if (configs.some((c) => c.name === body.name && c.id !== params.id)) return conflict(body.name)
    const config = toConfig(params.id as string, body)
    fakeApi.apps.set(
      appName,
      configs.map((c) => (c.id === params.id ? config : c)),
    )
    return HttpResponse.json(envelope([config]))
  }),

  http.delete(api('/v2/apps/:appName/configs/:id'), ({ params }) => {
    const appName = params.appName as string
    const kept = (fakeApi.apps.get(appName) ?? []).filter((c) => c.id !== params.id)
    if (kept.length > 0) fakeApi.apps.set(appName, kept)
    else fakeApi.apps.delete(appName)
    return HttpResponse.json(envelope([]))
  }),
]
