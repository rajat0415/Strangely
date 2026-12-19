import { createServer } from 'node:http'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { Server as IOServer } from 'socket.io'
import { io as ioClient } from 'socket.io-client'

import { config } from '../../config/index.js'
import { redis } from '../../config/redis.js'
import { createSession } from '../session/session.service.js'
import { socketAuthMiddleware } from '../../sockets/auth.js'
import { setIO } from '../../sockets/ioRegistry.js'
import { registerMatchmakingHandlers } from '../matchmaking/matchmaking.socket.js'
import { registerChatHandlers } from './chat.socket.js'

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
  io.close()
  await new Promise((resolve) => httpServer.close(resolve))
  await redis.quit()
})

afterEach(() => {
  openClients.forEach((c) => c.close())
  openClients.length = 0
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
  return { client, sessionId: session.sessionId }
}

function ack(client, event, payload) {
  return new Promise((resolve) => client.emit(event, payload, resolve))
}

function waitFor(client, event) {
  return new Promise((resolve) => client.once(event, resolve))
}

function neverFires(client, event, ms = 150) {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(resolve, ms)
    client.once(event, (payload) => {
      clearTimeout(timeoutId)
      reject(new Error(`${event} fired unexpectedly: ${JSON.stringify(payload)}`))
    })
  })
}

const manAttrs = { gender: 'man', wants: 'women', locationScope: 'worldwide', country: 'US' }
const womanAttrs = { gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'JP' }

async function matchTwo() {
  const a = await connectAuthenticated()
  const b = await connectAuthenticated()

  await ack(a.client, 'matchmaking:start', manAttrs)
  await Promise.all([ack(b.client, 'matchmaking:start', womanAttrs), waitFor(a.client, 'matchmaking:matched')])

  return { a, b }
}

describe('chat socket integration', () => {
  it('delivers a message only to the matched partner, with a sender ack', async () => {
    const { a, b } = await matchTwo()

    const [sendAck, message] = await Promise.all([
      ack(a.client, 'chat:send', { text: 'hello!', clientMessageId: 'm1' }),
      waitFor(b.client, 'chat:message'),
    ])

    expect(sendAck.ok).toBe(true)
    expect(typeof sendAck.timestamp).toBe('number')
    expect(message).toEqual({ id: 'm1', text: 'hello!', timestamp: sendAck.timestamp })
  })

  it('never delivers a message to the sender themselves', async () => {
    const { a } = await matchTwo()

    await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' }),
      neverFires(a.client, 'chat:message'),
    ])
  })

  it('rejects a send with no active room', async () => {
    const { client } = await connectAuthenticated()
    const response = await ack(client, 'chat:send', { text: 'hi', clientMessageId: 'm1' })
    expect(response).toEqual({ ok: false, error: 'NO_ACTIVE_ROOM' })
  })

  it('rejects an invalid payload (extra/forged fields are not silently dropped)', async () => {
    const { a } = await matchTwo()
    const response = await ack(a.client, 'chat:send', {
      text: 'hi',
      clientMessageId: 'm1',
      roomId: 'forged-room-id',
    })
    expect(response).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('rejects an empty/whitespace-only message', async () => {
    const { a } = await matchTwo()
    const response = await ack(a.client, 'chat:send', { text: '   ', clientMessageId: 'm1' })
    expect(response).toEqual({ ok: false, error: 'EMPTY_MESSAGE' })
  })

  it('an unauthorized third client has no way to reach the room (no room id to send)', async () => {
    const { b } = await matchTwo()
    const eve = await connectAuthenticated()

    // Eve has no active room of her own — there is no room-id field to even
    // attempt forging, so her own send is rejected the same way any
    // roomless session's would be.
    const response = await ack(eve.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' })
    expect(response).toEqual({ ok: false, error: 'NO_ACTIVE_ROOM' })

    await neverFires(b.client, 'chat:message')
  })

  it('retrying the same clientMessageId is accepted again but not re-delivered', async () => {
    const { a, b } = await matchTwo()

    const [firstAck] = await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'retry-1' }),
      waitFor(b.client, 'chat:message'),
    ])
    expect(firstAck.duplicate).toBe(false)

    const [secondAck] = await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'retry-1' }),
      neverFires(b.client, 'chat:message'),
    ])
    expect(secondAck.ok).toBe(true)
    expect(secondAck.duplicate).toBe(true)
  })

  it('typing indicators reach only the partner, and stop fires correctly', async () => {
    const { a, b } = await matchTwo()

    a.client.emit('chat:typing')
    await waitFor(b.client, 'chat:partner-typing')

    a.client.emit('chat:typing-stop')
    await waitFor(b.client, 'chat:partner-typing-stop')
  })

  it('typing events never reach anyone without an active room', async () => {
    const { client } = await connectAuthenticated()
    const other = await connectAuthenticated()

    client.emit('chat:typing')
    await neverFires(other.client, 'chat:partner-typing')
  })

  it('ending the chat (matchmaking:cancel) stops further delivery and notifies the partner', async () => {
    const { a, b } = await matchTwo()

    const partnerDisconnected = waitFor(b.client, 'matchmaking:partner-disconnected')
    await ack(a.client, 'matchmaking:cancel', {})
    await partnerDisconnected

    const response = await ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' })
    expect(response).toEqual({ ok: false, error: 'NO_ACTIVE_ROOM' })
  })

  it('chat:history returns prior messages to each matched participant, in order', async () => {
    const { a, b } = await matchTwo()

    await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' }),
      waitFor(b.client, 'chat:message'),
    ])
    await Promise.all([
      ack(b.client, 'chat:send', { text: 'hey', clientMessageId: 'm2' }),
      waitFor(a.client, 'chat:message'),
    ])

    const aHistory = await ack(a.client, 'chat:history', {})
    expect(aHistory.ok).toBe(true)
    expect(aHistory.messages).toEqual([
      { id: 'm1', text: 'hi', timestamp: expect.any(Number), kind: 'outgoing' },
      { id: 'm2', text: 'hey', timestamp: expect.any(Number), kind: 'incoming' },
    ])

    const bHistory = await ack(b.client, 'chat:history', {})
    expect(bHistory.messages).toEqual([
      { id: 'm1', text: 'hi', timestamp: expect.any(Number), kind: 'incoming' },
      { id: 'm2', text: 'hey', timestamp: expect.any(Number), kind: 'outgoing' },
    ])
  })

  it('chat:history ignores a forged roomId and returns an empty list for a session with no active room', async () => {
    const { client } = await connectAuthenticated()
    const response = await ack(client, 'chat:history', { roomId: 'someone-elses-room' })
    expect(response).toEqual({ ok: true, messages: [] })
  })

  it('an unrelated session can never retrieve another room’s history', async () => {
    const { a } = await matchTwo()
    await ack(a.client, 'chat:send', { text: 'secret', clientMessageId: 'm1' })

    const eve = await connectAuthenticated()
    const response = await ack(eve.client, 'chat:history', {})
    expect(response).toEqual({ ok: true, messages: [] })
  })

  it('a retried send does not duplicate the stored history', async () => {
    const { a, b } = await matchTwo()

    await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'retry-1' }),
      waitFor(b.client, 'chat:message'),
    ])
    await ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'retry-1' })

    const history = await ack(a.client, 'chat:history', {})
    expect(history.messages).toHaveLength(1)
  })

  it('ending the chat (matchmaking:cancel) deletes the room’s history', async () => {
    const { a, b } = await matchTwo()
    await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' }),
      waitFor(b.client, 'chat:message'),
    ])

    await Promise.all([
      ack(a.client, 'matchmaking:cancel', {}),
      waitFor(b.client, 'matchmaking:partner-disconnected'),
    ])

    const response = await ack(a.client, 'chat:history', {})
    expect(response).toEqual({ ok: true, messages: [] })
  })

  it('refreshing (re-querying history) does not delete an active room’s history', async () => {
    const { a, b } = await matchTwo()
    await Promise.all([
      ack(a.client, 'chat:send', { text: 'hi', clientMessageId: 'm1' }),
      waitFor(b.client, 'chat:message'),
    ])

    await ack(a.client, 'chat:history', {})
    await ack(a.client, 'chat:history', {})

    const response = await ack(b.client, 'chat:history', {})
    expect(response.messages).toHaveLength(1)
  })

  it('a recently-separated pair cannot immediately match again (cooldown)', async () => {
    const { a, b } = await matchTwo()

    await Promise.all([
      ack(a.client, 'matchmaking:cancel', {}),
      waitFor(b.client, 'matchmaking:partner-disconnected'),
    ])

    const aRetry = await ack(a.client, 'matchmaking:start', manAttrs)
    const bRetry = await ack(b.client, 'matchmaking:start', womanAttrs)

    // Both re-enter the queue (searching) rather than re-matching each other.
    expect(aRetry.status).toBe('searching')
    expect(bRetry.status).toBe('searching')
  })
})
