import { fileURLToPath } from 'node:url'
import { defineConfig, mergeConfig } from 'vitest/config'
import { testConfig } from '../vitest.base.ts'

export default mergeConfig(
  testConfig,
  defineConfig({
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      environment: 'node',
      include: ['test/**/*.test.ts'],
      setupFiles: ['./test/support/env.ts'],
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
)
