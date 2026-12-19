import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  test: {
    environment: 'jsdom',
    // jsdom 25+ leaves window.localStorage/sessionStorage undefined unless
    // a storage quota is set — needed for preferences.store.js's persist
    // middleware to work under test.
    environmentOptions: {
      jsdom: {
        storageQuota: 10_000_000,
      },
    },
    globals: true,
    setupFiles: ['./src/test/setup.js'],
  },
})
