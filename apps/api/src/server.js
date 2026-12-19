import { createServer } from 'node:http'
import { Server as SocketIOServer } from 'socket.io'

import { config, validateConfig } from './config/index.js'
import { closeRedis, redis } from './config/redis.js'
import { closeDatabase, connectDatabase } from './config/database.js'
import { createApp } from './app.js'
import { attachRedisAdapter } from './config/socketAdapter.js'
import { socketAuthMiddleware } from './sockets/auth.js'
import { setIO } from './sockets/ioRegistry.js'
import { registerPresenceHandlers } from './sockets/presence.js'
import { registerMatchmakingHandlers } from './modules/matchmaking/matchmaking.socket.js'
import { registerChatHandlers } from './modules/chat/chat.socket.js'

validateConfig()

const app = createApp()
const httpServer = createServer(app)

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: config.corsOrigins,
    credentials: true,
  },
})

setIO(io)
io.use(socketAuthMiddleware())
registerPresenceHandlers(io)
registerMatchmakingHandlers(io)
registerChatHandlers(io)

let closeAdapterClients = async () => {}

async function start() {
  await connectDatabase()
  closeAdapterClients = await attachRedisAdapter(io)

  httpServer.listen(config.port, () => {
    console.log(`[api] listening on port ${config.port} (${config.nodeEnv})`)
  })
}

start().catch((err) => {
  console.error(`[api] failed to start: ${err.message}`)
  process.exit(1)
})

async function shutdown(signal) {
  console.log(`[api] received ${signal}, shutting down...`)
  io.close()
  await new Promise((resolve) => httpServer.close(resolve))
  await closeAdapterClients()
  await closeDatabase()
  await closeRedis()
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

// Referenced so the Redis client is instantiated eagerly at startup rather
// than lazily on first session request.
void redis
