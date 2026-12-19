import { redis } from '../../config/redis.js'
import { config } from '../../config/index.js'
import { getState } from '../matchmaking/matchmaking.repository.js'
import { dedupKey, historyKey, rateLimitKey } from './chat.keys.js'

/**
 * Atomic fixed-window counter: increments, and sets the window TTL only on
 * the first increment of the window (so a crash between INCR and EXPIRE
 * can never leave a key that lives forever). Returns the post-increment
 * count so the caller compares it to the limit.
 */
const RATE_LIMIT_SCRIPT = `
local key = KEYS[1]
local windowSeconds = tonumber(ARGV[1])

local count = redis.call('INCR', key)
if count == 1 then
  redis.call('EXPIRE', key, windowSeconds)
end
return count
`

redis.defineCommand('chatRateLimitIncr', { numberOfKeys: 1, lua: RATE_LIMIT_SCRIPT })

/**
 * The single source of truth for "is this session currently in an active
 * chat room, and with whom" — reused directly from the Phase 4 matchmaking
 * state rather than duplicated into a chat-specific key. A session id is
 * never trusted as a room membership credential; this is the only place
 * that answers that question, and it is always keyed by the authenticated
 * session id, never a client-supplied room id.
 */
export async function getActiveRoomForSession(sessionId) {
  const state = await getState(sessionId)
  if (!state || state.status !== 'matched' || !state.roomId || !state.partnerSessionId) {
    return null
  }
  return { roomId: state.roomId, partnerSessionId: state.partnerSessionId }
}

/** @returns {Promise<boolean>} true if under the limit, false if this send should be rejected. */
export async function checkRateLimit(sessionId) {
  const count = await redis.chatRateLimitIncr(rateLimitKey(sessionId), config.chatRateLimitWindowSeconds)
  return count <= config.chatRateLimitMaxMessages
}

/** @returns {Promise<boolean>} true the first time this (sessionId, clientMessageId) pair
 * is seen, false on a retried/duplicate send — so the caller can safely no-op
 * instead of delivering the same message twice. */
export async function markMessageSeen(sessionId, clientMessageId) {
  const result = await redis.set(
    dedupKey(sessionId, clientMessageId),
    '1',
    'EX',
    config.chatMessageDedupTtlSeconds,
    'NX'
  )
  return result === 'OK'
}

/**
 * Appends one message to the room's temporary history, trims it to the
 * configured cap (oldest first out), and (re)sets its TTL — all in one
 * round trip. Called only for a message's first delivery (see
 * chat.service.js), so a retried clientMessageId is never stored twice.
 */
export async function appendMessageToHistory(roomId, message) {
  const key = historyKey(roomId)
  await redis
    .multi()
    .rpush(key, JSON.stringify(message))
    .ltrim(key, -config.chatHistoryMaxMessages, -1)
    .expire(key, config.chatHistoryTtlSeconds)
    .exec()
}

/**
 * Reads the room's full history, oldest first. Each stored entry is
 * validated before being handed back — a malformed/corrupted entry is
 * dropped rather than passed through to the client.
 */
export async function getMessageHistory(roomId) {
  const raw = await redis.lrange(historyKey(roomId), 0, -1)
  return raw
    .map((entry) => {
      try {
        const parsed = JSON.parse(entry)
        const { id, senderSessionId, text, timestamp } = parsed
        if (typeof id !== 'string' || typeof senderSessionId !== 'string') return null
        if (typeof text !== 'string' || typeof timestamp !== 'number') return null
        return { id, senderSessionId, text, timestamp }
      } catch {
        return null
      }
    })
    .filter(Boolean)
}
