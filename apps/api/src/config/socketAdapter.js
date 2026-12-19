import { createAdapter } from '@socket.io/redis-adapter'

import { redis } from './redis.js'

/**
 * Lets Socket.IO broadcasts (io.to('session:{id}').emit(...)) reach sockets
 * connected to a DIFFERENT backend instance — required for matchmaking
 * notifications to work when more than one Render instance is running,
 * since two users can be matched while connected to different processes.
 *
 * Important: this only fixes *socket delivery* across instances. It does
 * NOT make matchmaking reservation atomic across instances — that's already
 * handled independently by the Lua scripts in matchmaking.repository.js
 * operating against the single shared Redis. The adapter and the atomic
 * scripts solve two different problems; neither substitutes for the other.
 */
export async function attachRedisAdapter(io) {
  const pubClient = redis.duplicate()
  const subClient = redis.duplicate()

  await Promise.all([
    new Promise((resolve, reject) => {
      pubClient.once('ready', resolve)
      pubClient.once('error', reject)
    }),
    new Promise((resolve, reject) => {
      subClient.once('ready', resolve)
      subClient.once('error', reject)
    }),
  ])

  io.adapter(createAdapter(pubClient, subClient))

  return async function closeAdapterClients() {
    await Promise.allSettled([pubClient.quit(), subClient.quit()])
  }
}
