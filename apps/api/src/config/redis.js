import Redis from 'ioredis'

import { config } from './index.js'

/**
 * Shared Redis client. Required for session storage — never replaced with
 * in-memory storage, even in development. Credentials live only in
 * REDIS_URL and are never logged.
 */
export const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(attempt) {
    return Math.min(attempt * 200, 2000)
  },
})

redis.on('error', (err) => {
  console.error(`[redis] connection error: ${err.code || err.message}`)
})

redis.on('connect', () => {
  console.log('[redis] connected')
})

redis.on('reconnecting', () => {
  console.warn('[redis] reconnecting...')
})

export async function closeRedis() {
  await redis.quit()
}
