import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'

import { redis } from '../../config/redis.js'
import { setIO } from '../../sockets/ioRegistry.js'
import { createApp } from '../../app.js'

// session routes call getIO() on /end to disconnect sockets — stub it so
// these HTTP-only tests don't need a real Socket.IO server.
setIO({ in: () => ({ disconnectSockets: () => {} }) })

const app = createApp()

function extractCookie(res) {
  const setCookie = res.headers['set-cookie']
  return setCookie ? setCookie[0].split(';')[0] : null
}

beforeEach(async () => {
  await redis.flushdb()
})

afterAll(async () => {
  await redis.quit()
})

describe('POST /api/session/init', () => {
  it('creates a new session with an HttpOnly, SameSite cookie', async () => {
    const res = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ status: 'created' })
    expect(res.body.sessionRef).toBeTruthy()
    expect(res.body).not.toHaveProperty('token')
    expect(res.body).not.toHaveProperty('secret')

    const setCookie = res.headers['set-cookie'][0]
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)
    expect(setCookie).not.toMatch(/Secure/i) // SESSION_COOKIE_SECURE=false in test env
  })

  it('restores an existing valid session instead of creating a new one', async () => {
    const first = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')
    const cookie = extractCookie(first)

    const second = await request(app)
      .post('/api/session/init')
      .set('X-Requested-With', 'strangely')
      .set('Cookie', cookie)

    expect(second.status).toBe(200)
    expect(second.body.status).toBe('restored')
    expect(second.body.sessionRef).toBe(first.body.sessionRef)
  })

  it('rejects requests missing the CSRF header', async () => {
    const res = await request(app).post('/api/session/init')
    expect(res.status).toBe(403)
  })
})

describe('GET /api/session/me', () => {
  it('returns 401 with no session cookie', async () => {
    const res = await request(app).get('/api/session/me')
    expect(res.status).toBe(401)
  })

  it('returns the active session for a valid cookie', async () => {
    const init = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')
    const cookie = extractCookie(init)

    const res = await request(app).get('/api/session/me').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'active', sessionRef: init.body.sessionRef })
  })

  it('returns 401 for a tampered cookie', async () => {
    const init = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')
    const tampered = `strangely_sid=${init.body.sessionRef}.wrong-secret`

    const res = await request(app).get('/api/session/me').set('Cookie', tampered)
    expect(res.status).toBe(401)
  })
})

describe('POST /api/session/end', () => {
  it('revokes the session so it can no longer be used', async () => {
    const init = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')
    const cookie = extractCookie(init)

    const end = await request(app)
      .post('/api/session/end')
      .set('X-Requested-With', 'strangely')
      .set('Cookie', cookie)
    expect(end.status).toBe(200)
    expect(end.body.status).toBe('ended')

    const after = await request(app).get('/api/session/me').set('Cookie', cookie)
    expect(after.status).toBe(401)
  })

  it('rejects requests missing the CSRF header', async () => {
    const init = await request(app).post('/api/session/init').set('X-Requested-With', 'strangely')
    const cookie = extractCookie(init)

    const res = await request(app).post('/api/session/end').set('Cookie', cookie)
    expect(res.status).toBe(403)
  })

  it('returns 401 when ending without a session', async () => {
    const res = await request(app).post('/api/session/end').set('X-Requested-With', 'strangely')
    expect(res.status).toBe(401)
  })
})
