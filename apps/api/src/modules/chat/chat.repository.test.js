import { afterAll, beforeEach, describe, expect, it } from 'vitest'

import { redis } from '../../config/redis.js'
import { config } from '../../config/index.js'
import { reserveOrEnqueue, releaseSession } from '../matchmaking/matchmaking.repository.js'
import {
  appendMessageToHistory,
  checkRateLimit,
  getActiveRoomForSession,
  getMessageHistory,
  markMessageSeen,
} from './chat.repository.js'
import { historyKey } from './chat.keys.js'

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

  describe('appendMessageToHistory / getMessageHistory', () => {
    it('stores messages in Redis and returns them in original order', async () => {
      const roomId = await matchTwo()
      await appendMessageToHistory(roomId, { id: 'm1', senderSessionId: 'a', text: 'hi', timestamp: 1 })
      await appendMessageToHistory(roomId, { id: 'm2', senderSessionId: 'b', text: 'hey', timestamp: 2 })

      expect(await getMessageHistory(roomId)).toEqual([
        { id: 'm1', senderSessionId: 'a', text: 'hi', timestamp: 1 },
        { id: 'm2', senderSessionId: 'b', text: 'hey', timestamp: 2 },
      ])
    })

    it('returns an empty history for a room with no messages', async () => {
      const roomId = await matchTwo()
      expect(await getMessageHistory(roomId)).toEqual([])
    })

    it('drops a malformed stored entry instead of throwing', async () => {
      const roomId = await matchTwo()
      await redis.rpush(historyKey(roomId), 'not valid json', JSON.stringify({ id: 'm1', senderSessionId: 'a' }))
      await appendMessageToHistory(roomId, { id: 'm2', senderSessionId: 'b', text: 'ok', timestamp: 3 })

      expect(await getMessageHistory(roomId)).toEqual([{ id: 'm2', senderSessionId: 'b', text: 'ok', timestamp: 3 }])
    })

    it('caps history length, trimming the oldest messages first', async () => {
      const roomId = await matchTwo()
      const originalCap = config.chatHistoryMaxMessages
      config.chatHistoryMaxMessages = 3

      try {
        for (let i = 0; i < 5; i += 1) {
          await appendMessageToHistory(roomId, { id: `m${i}`, senderSessionId: 'a', text: `${i}`, timestamp: i })
        }
        const history = await getMessageHistory(roomId)
        expect(history.map((m) => m.id)).toEqual(['m2', 'm3', 'm4'])
      } finally {
        config.chatHistoryMaxMessages = originalCap
      }
    })

    it('ending a room (releaseSession) deletes its history', async () => {
      const roomId = await matchTwo()
      await appendMessageToHistory(roomId, { id: 'm1', senderSessionId: 'a', text: 'hi', timestamp: 1 })

      await releaseSession('a')

      expect(await getMessageHistory(roomId)).toEqual([])
      expect(await redis.exists(historyKey(roomId))).toBe(0)
    })
  })
})
