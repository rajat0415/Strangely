import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Server as IOServer } from 'socket.io'
import { io as ioClient } from 'socket.io-client'

// Vitest isolates each test file's module registry by default, so setting
// these before importing app code only affects this file's rate limiter.
process.env.CHAT_RATE_LIMIT_MAX_MESSAGES = '3'
process.env.CHAT_RATE_LIMIT_WINDOW_SECONDS = '60'

const { config } = await import('../../config/index.js')
const { redis } = await import('../../config/redis.js')
const { createSession } = await import('../session/session.service.js')
const { socketAuthMiddleware } = await import('../../sockets/auth.js')
const { setIO } = await import('../../sockets/ioRegistry.js')
const { registerMatchmakingHandlers } = await import('../matchmaking/matchmaking.socket.js')
const { registerChatHandlers } = await import('./chat.socket.js')

let httpServer
let io
let port
const openClients = []

beforeAll(async () => {
  await redis.flushdb()
  httpServer = createServer()
  io = new IOServer(httpServer)
  setIO(io)
  io.use(socketAuthMiddleware())
  registerMatchmakingHandlers(io)
  registerChatHandlers(io)
  await new Promise((resolve) => httpServer.listen(0, resolve))
  port = httpServer.address().port
})

afterAll(async () => {
  openClients.forEach((c) => c.close())
  io.close()
  await new Promise((resolve) => httpServer.close(resolve))
  await redis.quit()
})

async function connectAuthenticated() {
  const session = await createSession()
  const client = ioClient(`http://localhost:${port}`, {
    reconnection: false,
    extraHeaders: { Cookie: `${config.sessionCookieName}=${session.token}` },
  })
  openClients.push(client)
  await new Promise((resolve, reject) => {
    client.on('connect', resolve)
    client.on('connect_error', reject)
  })
  return client
}

function ack(client, event, payload) {
  return new Promise((resolve) => client.emit(event, payload, resolve))
}

function waitFor(client, event) {
  return new Promise((resolve) => client.once(event, resolve))
}

describe('chat per-session rate limiting', () => {
  it('rejects sends beyond the configured per-window limit', async () => {
    const a = await connectAuthenticated()
    const b = await connectAuthenticated()

    await ack(a, 'matchmaking:start', { gender: 'man', wants: 'women', locationScope: 'worldwide', country: 'US' })
    await Promise.all([
      ack(b, 'matchmaking:start', { gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'JP' }),
      waitFor(a, 'matchmaking:matched'),
    ])

    const results = []
    for (let i = 0; i < 4; i += 1) {
      results.push(await ack(a, 'chat:send', { text: `message ${i}`, clientMessageId: `m${i}` }))
    }

    expect(results.slice(0, 3).map((r) => r.ok)).toEqual([true, true, true])
    expect(results[3]).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })
})
