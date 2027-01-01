import { defineConfig } from 'vitest/config'

export const testConfig = defineConfig({
  test: {
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
  },
})
