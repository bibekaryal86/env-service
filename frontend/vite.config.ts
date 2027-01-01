import path from 'path'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@/components': path.resolve(import.meta.dirname, 'src/components/index.ts'),
      '@/constants': path.resolve(import.meta.dirname, 'src/constants/index.ts'),
      '@/pages': path.resolve(import.meta.dirname, 'src/pages/index.ts'),
      '@/queries': path.resolve(import.meta.dirname, 'src/queries/index.ts'),
      '@/routes': path.resolve(import.meta.dirname, 'src/routes/index.ts'),
      '@/services': path.resolve(import.meta.dirname, 'src/services/index.ts'),
      '@/stores': path.resolve(import.meta.dirname, 'src/stores/index.ts'),
      '@/styles': path.resolve(import.meta.dirname, 'src/styles/index.ts'),
      '@/tests': path.resolve(import.meta.dirname, 'src/tests/index.ts'),
      '@/types': path.resolve(import.meta.dirname, 'src/types/index.ts'),
      '@/utils': path.resolve(import.meta.dirname, 'src/utils/index.ts'),
    },
  },
  server: {
    port: 7701,
    strictPort: true,
    open: false,
    cors: true,
    proxy: {
      '/auth/api': {
        target: 'http://localhost:7801',
        changeOrigin: true,
        secure: false,
      },
      '/api': {
        target: 'http://localhost:7801',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Not vmThreads: it leaks memory from file to file, until the worker runs out of heap on small CI runners.
    pool: 'threads',
    environmentOptions: { jsdom: { url: 'http://localhost:3000' } },
    globals: true,
    setupFiles: ['./src/tests/setup.ts'],
    css: false,
    exclude: ['node_modules/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/tests/**', 'src/**/*.d.ts', 'src/main.tsx'],
    },
  },
})
