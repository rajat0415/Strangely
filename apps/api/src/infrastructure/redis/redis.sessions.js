import { redis } from '../../config/redis.js'
import { config } from '../../config/index.js'
import { sessionKey } from './redis.keys.js'

/**
 * Thin, atomic wrapper around the `session:{sessionId}` Redis key.
 * Each SET/EXPIRE below is a single Redis command, so there is no
 * read-modify-write race on create/renew/delete.
 */

export async function putSession(sessionId, record, ttlSeconds = config.sessionTtlSeconds) {
  await redis.set(sessionKey(sessionId), JSON.stringify(record), 'EX', ttlSeconds)
}

export async function getSessionRecord(sessionId) {
  const raw = await redis.get(sessionKey(sessionId))
  return raw ? JSON.parse(raw) : null
}

export async function touchSession(sessionId, ttlSeconds = config.sessionTtlSeconds) {
  await redis.expire(sessionKey(sessionId), ttlSeconds)
}

export async function deleteSession(sessionId) {
  await redis.del(sessionKey(sessionId))
}
