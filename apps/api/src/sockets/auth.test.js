import { createServer } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Server as IOServer } from 'socket.io'
import { io as ioClient } from 'socket.io-client'

import { config } from '../config/index.js'
import { redis } from '../config/redis.js'
import { createSession } from '../modules/session/session.service.js'
import { socketAuthMiddleware } from './auth.js'

let httpServer
let io
let port

beforeAll(async () => {
  await redis.flushdb()
  httpServer = createServer()
  io = new IOServer(httpServer)
  io.use(socketAuthMiddleware())
  io.on('connection', (socket) => {
    socket.emit('authenticated', socket.data.session.sessionId)
  })
  await new Promise((resolve) => httpServer.listen(0, resolve))
  port = httpServer.address().port
})

afterAll(async () => {
  io.close()
  await new Promise((resolve) => httpServer.close(resolve))
  await redis.quit()
})

function connect(cookieHeader) {
  return ioClient(`http://localhost:${port}`, {
    reconnection: false,
    extraHeaders: cookieHeader ? { Cookie: cookieHeader } : {},
  })
}

describe('socketAuthMiddleware', () => {
  it('rejects a connection with no session cookie', async () => {
    const client = connect()
    const err = await new Promise((resolve) => client.on('connect_error', resolve))
    expect(err.message).toBe('UNAUTHORIZED')
    client.close()
  })

  it('rejects a connection with a tampered session cookie', async () => {
    const session = await createSession()
    const client = connect(`${config.sessionCookieName}=${session.sessionId}.wrong-secret`)
    const err = await new Promise((resolve) => client.on('connect_error', resolve))
    expect(err.message).toBe('UNAUTHORIZED')
    client.close()
  })

  it('accepts a connection with a valid session cookie and attaches socket.data.session', async () => {
    const session = await createSession()
    const client = connect(`${config.sessionCookieName}=${session.token}`)
    const sessionId = await new Promise((resolve) => client.on('authenticated', resolve))
    expect(sessionId).toBe(session.sessionId)
    client.close()
  })
})
