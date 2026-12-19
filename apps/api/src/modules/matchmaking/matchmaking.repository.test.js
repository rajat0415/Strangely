import { afterAll, beforeEach, describe, expect, it } from 'vitest'

import { redis } from '../../config/redis.js'
import {
  QUEUE_ATTRS_KEY,
  QUEUE_ORDER_KEY,
  stateKey,
} from '../../infrastructure/redis/redis.matchmaking.keys.js'
import {
  blockSession,
  getRoom,
  getSessionRoomId,
  getState,
  isCooldownActive,
  releaseSession,
  reserveOrEnqueue,
} from './matchmaking.repository.js'

const attrsA = { gender: 'man', wants: 'women', locationScope: 'worldwide', country: 'US' }
const attrsB = { gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'JP' }

beforeEach(async () => {
  await redis.flushdb()
})

afterAll(async () => {
  await redis.quit()
})

describe('matchmaking.repository (integration, real Redis)', () => {
  it('enqueues the caller when the shortlist is empty', async () => {
    const result = await reserveOrEnqueue('a', attrsA, [])
    expect(result).toEqual({ status: 'searching' })

    expect(await redis.zscore(QUEUE_ORDER_KEY, 'a')).not.toBeNull()
    expect(await redis.hget(QUEUE_ATTRS_KEY, 'a')).toBeTruthy()
    expect(await getState('a')).toEqual({ status: 'searching' })
  })

  it('is idempotent: a second call for an already-searching session returns the same state', async () => {
    await reserveOrEnqueue('a', attrsA, [])
    const second = await reserveOrEnqueue('a', attrsA, [])
    expect(second).toEqual({ status: 'searching' })

    // still only one queue entry, not duplicated
    expect(await redis.zcard(QUEUE_ORDER_KEY)).toBe(1)
  })

  it('reserves a match when a shortlisted candidate is still eligible', async () => {
    await reserveOrEnqueue('b', attrsB, []) // b enqueues first

    const result = await reserveOrEnqueue('a', attrsA, ['b'])
    expect(result.status).toBe('matched')
    expect(result.partnerSessionId).toBe('b')
    expect(result.roomId).toBeTruthy()

    // b was removed from the queue
    expect(await redis.zscore(QUEUE_ORDER_KEY, 'b')).toBeNull()
    expect(await redis.hget(QUEUE_ATTRS_KEY, 'b')).toBeNull()

    // both sessions point at the same room
    const roomIdForA = await getSessionRoomId('a')
    const roomIdForB = await getSessionRoomId('b')
    expect(roomIdForA).toBe(result.roomId)
    expect(roomIdForB).toBe(result.roomId)

    const room = await getRoom(result.roomId)
    expect(room.participants.sort()).toEqual(['a', 'b'])
    expect(room.status).toBe('active')

    expect(await getState('b')).toEqual({
      status: 'matched',
      roomId: result.roomId,
      partnerSessionId: 'a',
    })
  })

  it('never double-books: an already-matched candidate in the shortlist is skipped', async () => {
    await reserveOrEnqueue('b', attrsB, [])
    await reserveOrEnqueue('a', attrsA, ['b']) // a matches with b

    // c tries to match with b too, but b is no longer available
    const result = await reserveOrEnqueue('c', attrsB, ['b'])
    expect(result).toEqual({ status: 'searching' })
  })

  it('skips a candidate blocked in either direction', async () => {
    await reserveOrEnqueue('b', attrsB, [])
    await blockSession('a', 'b')

    const result = await reserveOrEnqueue('a', attrsA, ['b'])
    expect(result).toEqual({ status: 'searching' })
    // b is untouched, still queued
    expect(await redis.hget(QUEUE_ATTRS_KEY, 'b')).toBeTruthy()
  })

  it('skips a candidate currently in cooldown with the caller', async () => {
    await reserveOrEnqueue('b', attrsB, [])
    await redis.set('mm:cooldown:a:b', '1', 'EX', 60)

    const result = await reserveOrEnqueue('a', attrsA, ['b'])
    expect(result).toEqual({ status: 'searching' })
  })

  it('prunes a stale queue entry it encounters instead of matching it', async () => {
    const staleTimestamp = Date.now() - 10 * 60 * 1000 // 10 minutes ago
    await redis.zadd(QUEUE_ORDER_KEY, staleTimestamp, 'b')
    await redis.hset(QUEUE_ATTRS_KEY, 'b', JSON.stringify(attrsB))

    const result = await reserveOrEnqueue('a', attrsA, ['b'])
    expect(result).toEqual({ status: 'searching' })
    expect(await redis.zscore(QUEUE_ORDER_KEY, 'b')).toBeNull()
    expect(await redis.hget(QUEUE_ATTRS_KEY, 'b')).toBeNull()
  })

  it('releaseSession on a searching session clears its queue entry and state', async () => {
    await reserveOrEnqueue('a', attrsA, [])
    const partner = await releaseSession('a')
    expect(partner).toBe(false)
    expect(await getState('a')).toBeNull()
    expect(await redis.zscore(QUEUE_ORDER_KEY, 'a')).toBeNull()
  })

  it('releaseSession on a matched session ends the room, clears both sides, and sets cooldown', async () => {
    await reserveOrEnqueue('b', attrsB, [])
    const { roomId } = await reserveOrEnqueue('a', attrsA, ['b'])

    const partner = await releaseSession('a')
    expect(partner).toBe('b')

    expect(await getState('a')).toBeNull()
    expect(await getState('b')).toBeNull()
    expect(await getRoom(roomId)).toBeNull()
    expect(await getSessionRoomId('a')).toBeNull()
    expect(await getSessionRoomId('b')).toBeNull()
    expect(await isCooldownActive('a', 'b')).toBe(true)
  })

  it('releaseSession is idempotent — calling it twice is safe', async () => {
    await reserveOrEnqueue('a', attrsA, [])
    expect(await releaseSession('a')).toBe(false)
    expect(await releaseSession('a')).toBe(false)
  })

  it('releaseSession on a session with no state at all is a safe no-op', async () => {
    expect(await releaseSession('ghost')).toBe(false)
  })
})

describe('concurrency: duplicate/parallel reservation attempts', () => {
  it('never lets two concurrent callers both reserve the same candidate', async () => {
    await reserveOrEnqueue('target', attrsB, [])

    // Many callers race to reserve the same single queued candidate.
    const contenders = Array.from({ length: 20 }, (_, i) => `contender-${i}`)
    const results = await Promise.all(
      contenders.map((id) => reserveOrEnqueue(id, attrsA, ['target']))
    )

    const matchedResults = results.filter((r) => r.status === 'matched')
    expect(matchedResults).toHaveLength(1)
    expect(matchedResults[0].partnerSessionId).toBe('target')

    // everyone else correctly fell back to searching
    expect(results.filter((r) => r.status === 'searching')).toHaveLength(19)

    // target's state reflects exactly one partner, and the queue is empty
    const targetState = await getState('target')
    expect(targetState.status).toBe('matched')
    expect(await redis.hget(QUEUE_ATTRS_KEY, 'target')).toBeNull()
  })

  it('under full concurrency, every session ends up in exactly one state (matched xor searching), never both', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `session-${i}`)
    // Every session targets every other session as a shortlist candidate —
    // maximal contention over who reserves whom.
    await Promise.all(
      ids.map((id) => reserveOrEnqueue(id, attrsA, ids.filter((other) => other !== id)))
    )

    const states = await Promise.all(ids.map((id) => redis.get(stateKey(id))))
    const parsed = states.map((s) => JSON.parse(s))

    // No sessionId appears as a partner more than once — the core
    // no-double-booking invariant, under maximal contention.
    const partnerCounts = {}
    for (const state of parsed) {
      if (state.status === 'matched') {
        partnerCounts[state.partnerSessionId] = (partnerCounts[state.partnerSessionId] || 0) + 1
      }
    }
    for (const count of Object.values(partnerCounts)) {
      expect(count).toBe(1)
    }
  })
})
