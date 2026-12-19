/**
 * Redis key structure for matchmaking. See docs/matchmaking.md for the full
 * write-up of each key's type, purpose, and TTL.
 *
 * Every key below is independent per sessionId/pair/room — none of them
 * span a hash tag, so this is NOT safe to run on Redis Cluster as-is (a Lua
 * script touching multiple keys requires them to hash to the same slot).
 * Single-node Redis / Redis Cloud non-clustered plans are fine.
 */

export const QUEUE_ORDER_KEY = 'mm:queue:order' // ZSET: sessionId -> joinedAt (ms)
export const QUEUE_ATTRS_KEY = 'mm:queue:attrs' // HASH: sessionId -> JSON attrs

export function stateKey(sessionId) {
  return `mm:state:${sessionId}` // STRING: JSON { status, roomId? }
}

export function roomKey(roomId) {
  return `mm:room:${roomId}` // HASH: { participants (JSON array), createdAt, status }
}

export function sessionRoomKey(sessionId) {
  return `mm:session:${sessionId}:room` // STRING: roomId
}

export function blockSetKey(sessionId) {
  return `mm:blocks:${sessionId}` // SET: sessionIds this session has blocked
}

export function cooldownKey(pairKey) {
  return `mm:cooldown:${pairKey}` // STRING "1", TTL-only existence check
}
