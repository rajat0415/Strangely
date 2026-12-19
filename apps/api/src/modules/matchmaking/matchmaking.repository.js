import { randomBytes } from 'node:crypto'

import { redis } from '../../config/redis.js'
import { config } from '../../config/index.js'
import {
  QUEUE_ATTRS_KEY,
  QUEUE_ORDER_KEY,
  blockSetKey,
  cooldownKey,
  roomKey,
  sessionRoomKey,
  stateKey,
} from '../../infrastructure/redis/redis.matchmaking.keys.js'
import { pairKey } from './matching.rules.js'

/**
 * Atomically reserves a match from a pre-filtered shortlist, or enqueues the
 * caller if none of the shortlist is still eligible. Redis is single-
 * threaded for Lua execution, so this entire sequence — re-checking
 * eligibility, removing the candidate from the queue, creating the room,
 * and writing both sessions' state — happens as one indivisible step. Two
 * concurrent callers can never both reserve the same candidate: whichever
 * EVAL runs first wins, and the second one's HGET on that candidate's
 * attrs will simply come back empty, so it moves on (or enqueues itself).
 *
 * The shortlist itself (preference compatibility) is computed beforehand in
 * JS via matching.rules.js — that's safe because a queued session's
 * declared attributes never change while it waits. What genuinely needs to
 * be atomic is re-verifying *availability* (still queued, not blocked, not
 * in cooldown) and performing the reservation — exactly what this script
 * does, without re-implementing the gender/location rules in Lua.
 *
 * NOT Redis Cluster safe: keys touched span arbitrary session/room ids with
 * no shared hash tag. Fine for a single Redis node (incl. non-clustered
 * Redis Cloud plans); would need `{tag}`-style key hashing to run on
 * Cluster.
 */
const RESERVE_OR_ENQUEUE_SCRIPT = `
local orderKey = KEYS[1]
local attrsKey = KEYS[2]

local self = ARGV[1]
local selfAttrs = ARGV[2]
local now = tonumber(ARGV[3])
local queueTtl = tonumber(ARGV[4])
local roomTtl = tonumber(ARGV[5])
local roomId = ARGV[6]
local numCandidates = tonumber(ARGV[7])

local existingState = redis.call('GET', 'mm:state:' .. self)
if existingState then
  return existingState
end

for i = 1, numCandidates do
  local candidate = ARGV[7 + i]
  if candidate ~= self then
    local candidateAttrs = redis.call('HGET', attrsKey, candidate)
    if candidateAttrs then
      local joinedAt = redis.call('ZSCORE', orderKey, candidate)
      local staleMs = queueTtl * 1000
      if (not joinedAt) or ((now - tonumber(joinedAt)) > staleMs) then
        redis.call('ZREM', orderKey, candidate)
        redis.call('HDEL', attrsKey, candidate)
      else
        -- Still present in the queue (attrs hash + fresh order entry) is
        -- the authoritative "still waiting, not yet reserved" signal —
        -- removal from the queue and the state transition to 'matched'
        -- happen together, atomically, further down. A normal queued
        -- candidate also has its own 'searching' state key, so that key's
        -- mere presence says nothing about eligibility here.
        local pk
        if self < candidate then pk = self .. ':' .. candidate else pk = candidate .. ':' .. self end

        local blockedByCandidate = redis.call('SISMEMBER', 'mm:blocks:' .. candidate, self)
        local blockedBySelf = redis.call('SISMEMBER', 'mm:blocks:' .. self, candidate)
        local inCooldown = redis.call('EXISTS', 'mm:cooldown:' .. pk)

        if blockedByCandidate == 0 and blockedBySelf == 0 and inCooldown == 0 then
          redis.call('ZREM', orderKey, candidate)
          redis.call('HDEL', attrsKey, candidate)

          redis.call('HSET', 'mm:room:' .. roomId,
            'participants', cjson.encode({ self, candidate }),
            'createdAt', now,
            'status', 'active')
          redis.call('EXPIRE', 'mm:room:' .. roomId, roomTtl)

          redis.call('SET', 'mm:session:' .. self .. ':room', roomId, 'EX', roomTtl)
          redis.call('SET', 'mm:session:' .. candidate .. ':room', roomId, 'EX', roomTtl)

          local selfState = cjson.encode({ status = 'matched', roomId = roomId, partnerSessionId = candidate })
          local candidateStateOut = cjson.encode({ status = 'matched', roomId = roomId, partnerSessionId = self })
          redis.call('SET', 'mm:state:' .. self, selfState, 'EX', roomTtl)
          redis.call('SET', 'mm:state:' .. candidate, candidateStateOut, 'EX', roomTtl)

          return selfState
        end
      end
    end
  end
end

redis.call('ZADD', orderKey, now, self)
redis.call('HSET', attrsKey, self, selfAttrs)
local searchingState = cjson.encode({ status = 'searching' })
redis.call('SET', 'mm:state:' .. self, searchingState, 'EX', queueTtl)
return searchingState
`

/**
 * Removes a session from the queue/state (and ends its room, if matched),
 * applying the recently-matched cooldown. Used for cancel, ordinary socket
 * disconnect, and session revocation — all three need identical cleanup,
 * and all three must be idempotent (calling this twice, or on a session
 * with no state at all, is always a safe no-op).
 */
const RELEASE_SESSION_SCRIPT = `
local orderKey = KEYS[1]
local attrsKey = KEYS[2]

local self = ARGV[1]
local cooldownSec = tonumber(ARGV[2])

local stateRaw = redis.call('GET', 'mm:state:' .. self)

redis.call('ZREM', orderKey, self)
redis.call('HDEL', attrsKey, self)
redis.call('DEL', 'mm:state:' .. self)

if not stateRaw then
  return false
end

local ok, state = pcall(cjson.decode, stateRaw)
if not ok or type(state) ~= 'table' then
  return false
end

if state.status == 'matched' and state.roomId and state.partnerSessionId then
  local partner = state.partnerSessionId
  redis.call('DEL', 'mm:room:' .. state.roomId)
  redis.call('DEL', 'mm:session:' .. self .. ':room')
  redis.call('DEL', 'mm:session:' .. partner .. ':room')
  redis.call('DEL', 'mm:state:' .. partner)

  local pk
  if self < partner then pk = self .. ':' .. partner else pk = partner .. ':' .. self end
  redis.call('SET', 'mm:cooldown:' .. pk, '1', 'EX', cooldownSec)

  return partner
end

return false
`

redis.defineCommand('mmReserveOrEnqueue', { numberOfKeys: 2, lua: RESERVE_OR_ENQUEUE_SCRIPT })
redis.defineCommand('mmReleaseSession', { numberOfKeys: 2, lua: RELEASE_SESSION_SCRIPT })

export function generateRoomId() {
  return randomBytes(16).toString('hex')
}

/**
 * @returns {Promise<{status: 'matched', roomId: string, partnerSessionId: string} | {status: 'searching'}>}
 */
export async function reserveOrEnqueue(sessionId, attrs, shortlistSessionIds) {
  const now = Date.now()
  const roomId = generateRoomId()
  const args = [
    sessionId,
    JSON.stringify(attrs),
    now,
    config.matchmakingQueueTtlSeconds,
    config.matchmakingRoomTtlSeconds,
    roomId,
    shortlistSessionIds.length,
    ...shortlistSessionIds,
  ]
  const result = await redis.mmReserveOrEnqueue(QUEUE_ORDER_KEY, QUEUE_ATTRS_KEY, ...args)
  return JSON.parse(result)
}

/** @returns {Promise<string | false>} the partner's sessionId if a matched room was ended, else false. */
export async function releaseSession(sessionId) {
  const result = await redis.mmReleaseSession(
    QUEUE_ORDER_KEY,
    QUEUE_ATTRS_KEY,
    sessionId,
    config.matchmakingCooldownSeconds
  )
  return result || false
}

export async function getState(sessionId) {
  const raw = await redis.get(stateKey(sessionId))
  return raw ? JSON.parse(raw) : null
}

export async function getRoom(roomId) {
  const fields = await redis.hgetall(roomKey(roomId))
  if (!fields || !fields.participants) return null
  return {
    participants: JSON.parse(fields.participants),
    createdAt: Number(fields.createdAt),
    status: fields.status,
  }
}

export async function getSessionRoomId(sessionId) {
  return redis.get(sessionRoomKey(sessionId))
}

/** Bounded, read-only scan of the oldest queue entries — advisory only; the
 * only authoritative check is inside reserveOrEnqueue. Never scans the
 * entire queue regardless of its size. */
export async function scanQueueCandidates(limit = config.matchmakingCandidateScanLimit) {
  const ids = await redis.zrange(QUEUE_ORDER_KEY, 0, limit - 1)
  if (ids.length === 0) return []

  const attrsList = await redis.hmget(QUEUE_ATTRS_KEY, ...ids)
  return ids
    .map((sessionId, i) => {
      const raw = attrsList[i]
      if (!raw) return null
      return { sessionId, ...JSON.parse(raw) }
    })
    .filter(Boolean)
}

export async function blockSession(blockerSessionId, blockedSessionId) {
  await redis.sadd(blockSetKey(blockerSessionId), blockedSessionId)
}

export async function isCooldownActive(sessionIdA, sessionIdB) {
  const exists = await redis.exists(cooldownKey(pairKey(sessionIdA, sessionIdB)))
  return exists === 1
}
