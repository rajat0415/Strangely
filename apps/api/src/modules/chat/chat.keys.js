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
