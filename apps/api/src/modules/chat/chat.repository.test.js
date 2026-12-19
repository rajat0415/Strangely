import { afterAll, beforeEach, describe, expect, it } from 'vitest'

import { redis } from '../../config/redis.js'
import { config } from '../../config/index.js'
import { reserveOrEnqueue, releaseSession } from '../matchmaking/matchmaking.repository.js'
import { checkRateLimit, getActiveRoomForSession, markMessageSeen } from './chat.repository.js'

const attrsA = { gender: 'man', wants: 'women', locationScope: 'worldwide', country: 'US' }
const attrsB = { gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'JP' }

beforeEach(async () => {
  await redis.flushdb()
})

afterAll(async () => {
  await redis.quit()
})

async function matchTwo() {
  await reserveOrEnqueue('a', attrsA, [])
  const result = await reserveOrEnqueue('b', attrsB, ['a'])
  expect(result.status).toBe('matched')
  return result.roomId
}

describe('chat.repository', () => {
  describe('getActiveRoomForSession', () => {
    it('returns null for a session with no matchmaking state at all', async () => {
      expect(await getActiveRoomForSession('ghost')).toBeNull()
    })

    it('returns null for a session that is only searching, not matched', async () => {
      await reserveOrEnqueue('solo', attrsA, [])
      expect(await getActiveRoomForSession('solo')).toBeNull()
    })

    it('returns the room and partner for a matched session, from each side', async () => {
      const roomId = await matchTwo()

      expect(await getActiveRoomForSession('a')).toEqual({ roomId, partnerSessionId: 'b' })
      expect(await getActiveRoomForSession('b')).toEqual({ roomId, partnerSessionId: 'a' })
    })

    it('returns null once the room has ended', async () => {
      await matchTwo()
      await releaseSession('a')

      expect(await getActiveRoomForSession('a')).toBeNull()
      expect(await getActiveRoomForSession('b')).toBeNull()
    })

    it('a third, unrelated session never resolves someone else’s room', async () => {
      await matchTwo()
      expect(await getActiveRoomForSession('eve')).toBeNull()
    })
  })

  describe('checkRateLimit', () => {
    it('allows sends up to the configured limit, then rejects further sends in the same window', async () => {
      for (let i = 0; i < config.chatRateLimitMaxMessages; i += 1) {
        expect(await checkRateLimit('rl-session')).toBe(true)
      }
      expect(await checkRateLimit('rl-session')).toBe(false)
    })

    it('tracks each session independently', async () => {
      for (let i = 0; i < config.chatRateLimitMaxMessages; i += 1) {
        await checkRateLimit('rl-a')
      }
      expect(await checkRateLimit('rl-a')).toBe(false)
      expect(await checkRateLimit('rl-b')).toBe(true)
    })
  })

  describe('markMessageSeen', () => {
    it('returns true the first time a (session, clientMessageId) pair is seen', async () => {
      expect(await markMessageSeen('a', 'msg-1')).toBe(true)
    })

    it('returns false on a retried/duplicate clientMessageId', async () => {
      await markMessageSeen('a', 'msg-1')
      expect(await markMessageSeen('a', 'msg-1')).toBe(false)
    })

    it('does not collide across different sessions using the same clientMessageId', async () => {
      await markMessageSeen('a', 'msg-1')
      expect(await markMessageSeen('b', 'msg-1')).toBe(true)
    })
  })
})
