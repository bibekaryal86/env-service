import { describe, expect, it } from 'vitest'

// The docs are only served in sandbox, where an error in them stops the server from starting
describe('openapi document', () => {
  it('builds, with every path', async () => {
    const { openApiDocument } = await import('../src/docs/openapi')
    const document = openApiDocument()
    expect(Object.keys(document.paths ?? {}).sort()).toEqual([
      '/api/v1/tests/ping',
      '/api/v1/{appName}',
      '/api/v2/apps',
      '/api/v2/apps/{appName}/configs',
      '/api/v2/apps/{appName}/configs/{id}',
    ])
  })
})
