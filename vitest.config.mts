import path from 'node:path'
import { defineConfig } from 'vitest/config'

import { testEnv } from './tests/test-env'

export default defineConfig({
  resolve: {
    alias: {
      '@payload-config': path.resolve('src/payload.config.ts'),
      '@': path.resolve('src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/int/**/*.test.ts'],
    globalSetup: ['tests/vitest-setup.ts'],
    env: testEnv('ismatimes_test'),
    // All tests share one test database.
    fileParallelism: false,
    // Photos are really resized in some tests, which takes longer on a busy computer.
    testTimeout: 20_000,
  },
})
