import { ReadableStream, WritableStream, TransformStream } from 'node:stream/web'

Object.assign(globalThis, {
  ReadableStream,
  WritableStream,
  TransformStream,
})

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'

const { server } = await import('./mocks/server')

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => server.close())
