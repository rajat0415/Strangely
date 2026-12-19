import { config } from '../../config/index.js'
import {
  deleteSession,
  getSessionRecord,
  putSession,
  touchSession,
} from '../../infrastructure/redis/redis.sessions.js'
import { generateSessionId, generateSessionSecret, hashSecret, secretMatches } from './session.crypto.js'

export function encodeToken(sessionId, secret) {
  return `${sessionId}.${secret}`
}

export function decodeToken(token) {
  if (!token || typeof token !== 'string') return null
  const separatorIndex = token.indexOf('.')
  if (separatorIndex <= 0) return null

  const sessionId = token.slice(0, separatorIndex)
  const secret = token.slice(separatorIndex + 1)
  if (!sessionId || !secret) return null

  return { sessionId, secret }
}

/**
 * `country` is resolved once, server-side, from the visitor's IP at the
 * HTTP layer (see session.routes.js) and stored for the session's whole
 * lifetime — never re-derived from, or overridable by, anything the client
 * sends afterwards. Null means "couldn't be determined," never a guess.
 */
export async function createSession(country = null) {
  const sessionId = generateSessionId()
  const secret = generateSessionSecret()
  const createdAt = Date.now()
  const ttlSeconds = config.sessionTtlSeconds
  const expiresAt = createdAt + ttlSeconds * 1000

  await putSession(sessionId, { secretHash: hashSecret(secret), createdAt, expiresAt, country }, ttlSeconds)

  return { token: encodeToken(sessionId, secret), sessionId, createdAt, expiresAt, country }
}

/**
 * Validates a bearer token (`{sessionId}.{secret}`) against Redis.
 * Returns public session info, or null for any invalid/unknown/expired/
 * tampered token — callers must never distinguish these cases in responses.
 */
export async function validateToken(token) {
  const decoded = decodeToken(token)
  if (!decoded) return null

  const record = await getSessionRecord(decoded.sessionId)
  if (!record) return null

  if (!secretMatches(decoded.secret, record.secretHash)) return null

  if (record.expiresAt <= Date.now()) {
    await deleteSession(decoded.sessionId)
    return null
  }

  return {
    sessionId: decoded.sessionId,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    country: record.country ?? null,
  }
}

/** Sliding-window renewal: extends both the Redis TTL and the stored
 * expiresAt field used by validateToken. Returns null if the session is
 * already gone. */
export async function renewSession(sessionId) {
  const record = await getSessionRecord(sessionId)
  if (!record) return null

  const ttlSeconds = config.sessionTtlSeconds
  const expiresAt = Date.now() + ttlSeconds * 1000
  await putSession(sessionId, { ...record, expiresAt }, ttlSeconds)
  return expiresAt
}

export async function endSession(sessionId) {
  await deleteSession(sessionId)
}

/** Looks up another session's (e.g. a matched partner's) already-resolved
 * country without re-validating its token — used only for display
 * (matchmaking match/recovery results), never to authenticate anything. */
export async function getSessionCountry(sessionId) {
  const record = await getSessionRecord(sessionId)
  return record?.country ?? null
}

// Re-exported for call sites that only need to bump TTL without touching expiresAt.
export { touchSession }
