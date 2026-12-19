import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'

// Vitest isolates each test file's module registry by default, so setting
// these before importing app code only affects this file's rate limiter.
process.env.SESSION_INIT_RATE_LIMIT_MAX = '3'
process.env.SESSION_INIT_RATE_LIMIT_WINDOW_MS = '60000'

const { redis } = await import('../../config/redis.js')
const { setIO } = await import('../../sockets/ioRegistry.js')
const { createApp } = await import('../../app.js')

setIO({ in: () => ({ disconnectSockets: () => {} }) })
const app = createApp()

beforeAll(async () => {
  await redis.flushdb()
})

afterAll(async () => {
  await redis.quit()
})

describe('session init rate limiting', () => {
  it('blocks session/init after the configured max requests from one client', async () => {
    const responses = []
    for (let i = 0; i < 4; i += 1) {
      responses.push(await request(app).post('/api/session/init').set('X-Requested-With', 'strangely'))
    }

    const statuses = responses.map((r) => r.status)
    expect(statuses.slice(0, 3)).toEqual([201, 201, 201])
    expect(statuses[3]).toBe(429)
  })
})
