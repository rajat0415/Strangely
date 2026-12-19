import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.js'],
    hookTimeout: 20000,
    testTimeout: 10000,
    // All integration tests share one real Redis database (db 15) rather
    // than a mock, so test files must not run concurrently — a flushdb()
    // in one file would otherwise race with in-flight state in another.
    fileParallelism: false,
  },
})
