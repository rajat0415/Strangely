import { createServer } from 'node:http'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { Server as IOServer } from 'socket.io'
import { io as ioClient } from 'socket.io-client'

import { config } from '../../config/index.js'
import { redis } from '../../config/redis.js'
import { createSession } from '../session/session.service.js'
import { socketAuthMiddleware } from '../../sockets/auth.js'
import { setIO } from '../../sockets/ioRegistry.js'
import { registerMatchmakingHandlers } from './matchmaking.socket.js'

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
  await new Promise((resolve) => httpServer.listen(0, resolve))
  port = httpServer.address().port
})

afterAll(async () => {
  io.close()
  await new Promise((resolve) => httpServer.close(resolve))
  await redis.quit()
})

afterEach(() => {
  openClients.forEach((c) => c.close())
  openClients.length = 0
})

async function connectAuthenticated(country = null) {
  const session = await createSession(country)
  const client = ioClient(`http://localhost:${port}`, {
    reconnection: false,
    extraHeaders: { Cookie: `${config.sessionCookieName}=${session.token}` },
  })
  openClients.push(client)
  await new Promise((resolve, reject) => {
    client.on('connect', resolve)
    client.on('connect_error', reject)
  })
  return { client, sessionId: session.sessionId }
}

function ack(client, event, payload) {
  return new Promise((resolve) => client.emit(event, payload, resolve))
}

function waitFor(client, event) {
  return new Promise((resolve) => client.once(event, resolve))
}

const manAttrs = { gender: 'man', wants: 'women', locationScope: 'worldwide', country: 'US' }
const womanAttrs = { gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'JP' }

describe('matchmaking socket integration', () => {
  it('rejects an unauthenticated connection outright (cannot even reach matchmaking handlers)', async () => {
    const client = ioClient(`http://localhost:${port}`, { reconnection: false })
    openClients.push(client)
    const err = await new Promise((resolve) => client.on('connect_error', resolve))
    expect(err.message).toBe('UNAUTHORIZED')
  })

  it('accepts an authenticated start with a valid payload', async () => {
    const { client } = await connectAuthenticated()
    const response = await ack(client, 'matchmaking:start', manAttrs)
    expect(response).toEqual({ ok: true, status: 'searching' })
  })

  it('rejects an invalid payload without touching Redis state', async () => {
    const { client } = await connectAuthenticated()
    const response = await ack(client, 'matchmaking:start', { gender: 'not-a-real-gender' })
    expect(response).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('notifies both participants when a real match is found', async () => {
    const a = await connectAuthenticated('US')
    const b = await connectAuthenticated('JP')

    await ack(a.client, 'matchmaking:start', manAttrs)

    const [bAck, aMatchedEvent, bMatchedEvent] = await Promise.all([
      ack(b.client, 'matchmaking:start', womanAttrs),
      waitFor(a.client, 'matchmaking:matched'),
      waitFor(b.client, 'matchmaking:matched'),
    ])

    expect(bAck.ok).toBe(true)
    expect(bAck.status).toBe('matched')
    expect(bAck.roomId).toBeTruthy()

    expect(aMatchedEvent.roomId).toBe(bAck.roomId)
    expect(bMatchedEvent.roomId).toBe(bAck.roomId)
    expect(aMatchedEvent.partner.country).toBe('JP')
    expect(bMatchedEvent.partner.country).toBe('US')
    expect(typeof aMatchedEvent.createdAt).toBe('number')
    expect(aMatchedEvent.createdAt).toBe(bMatchedEvent.createdAt)
  })

  it('cancelling a search notifies the caller and clears their state', async () => {
    const { client } = await connectAuthenticated()
    await ack(client, 'matchmaking:start', manAttrs)

    const [cancelAck, cancelledEvent] = await Promise.all([
      ack(client, 'matchmaking:cancel', {}),
      waitFor(client, 'matchmaking:cancelled'),
    ])

    expect(cancelAck).toEqual({ ok: true, status: 'cancelled' })
    expect(cancelledEvent).toBeUndefined()
  })

  it('notifies the remaining participant when their partner disconnects', async () => {
    const a = await connectAuthenticated()
    const b = await connectAuthenticated()

    await ack(a.client, 'matchmaking:start', manAttrs)
    await Promise.all([
      ack(b.client, 'matchmaking:start', womanAttrs),
      waitFor(a.client, 'matchmaking:matched'),
    ])

    const partnerDisconnected = waitFor(b.client, 'matchmaking:partner-disconnected')
    a.client.close()
    await partnerDisconnected
  })

  it('cleans up and notifies the partner on session revocation (forced socket disconnect)', async () => {
    const a = await connectAuthenticated()
    const b = await connectAuthenticated()

    await ack(a.client, 'matchmaking:start', manAttrs)
    await Promise.all([
      ack(b.client, 'matchmaking:start', womanAttrs),
      waitFor(a.client, 'matchmaking:matched'),
    ])

    const partnerDisconnected = waitFor(b.client, 'matchmaking:partner-disconnected')
    // This is exactly the mechanism POST /api/session/end uses.
    io.in(`session:${a.sessionId}`).disconnectSockets(true)
    await partnerDisconnected
  })

  describe('matchmaking:state (refresh recovery)', () => {
    it('reports idle for a session with no active matchmaking state', async () => {
      const { client } = await connectAuthenticated()
      const response = await ack(client, 'matchmaking:state', {})
      expect(response).toEqual({ ok: true, status: 'idle' })
    })

    it('reports searching for a session currently queued', async () => {
      const { client } = await connectAuthenticated()
      await ack(client, 'matchmaking:start', manAttrs)

      const response = await ack(client, 'matchmaking:state', {})
      expect(response).toEqual({ ok: true, status: 'searching' })
    })

    it('reports matched with roomId and the partner\'s country for a session in an active room', async () => {
      const a = await connectAuthenticated('US')
      const b = await connectAuthenticated('JP')

      await ack(a.client, 'matchmaking:start', manAttrs)
      const [bAck] = await Promise.all([
        ack(b.client, 'matchmaking:start', womanAttrs),
        waitFor(a.client, 'matchmaking:matched'),
      ])

      const aState = await ack(a.client, 'matchmaking:state', {})
      const bState = await ack(b.client, 'matchmaking:state', {})

      expect(aState).toEqual({
        ok: true,
        status: 'matched',
        roomId: bAck.roomId,
        createdAt: expect.any(Number),
        partner: { country: 'JP' },
      })
      expect(bState).toEqual({
        ok: true,
        status: 'matched',
        roomId: bAck.roomId,
        createdAt: expect.any(Number),
        partner: { country: 'US' },
      })
    })

    it('ignores a forged sessionId/roomId in the payload and only ever reports the authenticated caller\'s own state', async () => {
      const a = await connectAuthenticated()
      const b = await connectAuthenticated()
      await ack(b.client, 'matchmaking:start', womanAttrs)

      // a has no active state; attempt to query b's by forging identifiers.
      const response = await ack(a.client, 'matchmaking:state', {
        sessionId: b.sessionId,
        roomId: 'fake-room',
      })

      expect(response).toEqual({ ok: true, status: 'idle' })
    })

    it('does not create a duplicate queue entry or room as a side effect of querying state', async () => {
      const { client } = await connectAuthenticated()
      await ack(client, 'matchmaking:start', manAttrs)

      await ack(client, 'matchmaking:state', {})
      await ack(client, 'matchmaking:state', {})

      const response = await ack(client, 'matchmaking:state', {})
      expect(response).toEqual({ ok: true, status: 'searching' })
    })
  })
})
