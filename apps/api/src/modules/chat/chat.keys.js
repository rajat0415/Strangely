/**
 * Chat deliberately introduces only two new Redis keys. Room membership and
 * authorization are NOT duplicated here — they're read straight from the
 * Phase 4 matchmaking state (`mm:state:{sessionId}` via
 * matchmaking.repository.getState), which is already the authoritative
 * record of "who is this session's current partner, in which room."
 */

export function rateLimitKey(sessionId) {
  return `chat:ratelimit:${sessionId}` // STRING counter, short TTL window
}

export function dedupKey(sessionId, clientMessageId) {
  return `chat:dedup:${sessionId}:${clientMessageId}` // STRING "1", TTL-only existence check
}

/**
 * Temporary, room-scoped message history — survives a refresh so a
 * reconnecting participant can recover the conversation, but never outlives
 * the room: matchmaking's RELEASE_SESSION_SCRIPT (see
 * matchmaking.repository.js) deletes this same key the moment the room
 * ends (Next, End Chat, or partner disconnect), and it also carries its own
 * TTL as a safety net for an abandoned/expired room.
 */
export function historyKey(roomId) {
  return `chat:history:${roomId}` // LIST of JSON { id, senderSessionId, text, timestamp }, oldest first
}
