import { afterAll, beforeEach, describe, expect, it } from 'vitest'

import { redis } from '../../config/redis.js'
import { getSessionRecord, putSession } from '../../infrastructure/redis/redis.sessions.js'
import { createSession, endSession, renewSession, validateToken } from './session.service.js'

// These run against a real local Redis (db 15), not a mock — see src/test/setup.js.

beforeEach(async () => {
  await redis.flushdb()
})

afterAll(async () => {
  await redis.quit()
})

describe('session.service (integration, real Redis)', () => {
  it('creates a session whose token validates successfully', async () => {
    const session = await createSession()
    const validated = await validateToken(session.token)
    expect(validated).toMatchObject({ sessionId: session.sessionId, createdAt: session.createdAt })
  })

  it('rejects a token for an unknown session id', async () => {
    expect(await validateToken('0123456789abcdef0123456789abcdef.some-secret')).toBeNull()
  })

  it('rejects a malformed token', async () => {
    expect(await validateToken('not-a-valid-token')).toBeNull()
    expect(await validateToken('')).toBeNull()
    expect(await validateToken(null)).toBeNull()
  })

  it('rejects a real session id paired with the wrong secret', async () => {
    const session = await createSession()
    expect(await validateToken(`${session.sessionId}.not-the-real-secret`)).toBeNull()
  })

  it('rejects an expired session and cleans it up from Redis', async () => {
    const session = await createSession()
    const record = await getSessionRecord(session.sessionId)
    await putSession(session.sessionId, { ...record, expiresAt: Date.now() - 1000 }, 5)

    expect(await validateToken(session.token)).toBeNull()
    expect(await getSessionRecord(session.sessionId)).toBeNull()
  })

  it('revokes a session immediately via endSession', async () => {
    const session = await createSession()
    await endSession(session.sessionId)
    expect(await validateToken(session.token)).toBeNull()
  })

  it('renewSession extends expiresAt and keeps the same secret valid', async () => {
    const session = await createSession()
    const renewedExpiry = await renewSession(session.sessionId)

    expect(renewedExpiry).toBeGreaterThanOrEqual(session.expiresAt)
    expect(await validateToken(session.token)).not.toBeNull()
  })

  it('renewSession on an unknown session id is a no-op, not an error', async () => {
    expect(await renewSession('does-not-exist')).toBeNull()
  })
})
