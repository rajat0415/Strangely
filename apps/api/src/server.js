import { createServer } from 'node:http'
import { Server as SocketIOServer } from 'socket.io'

import { config } from './config/index.js'
import { createApp } from './app.js'

const app = createApp()
const httpServer = createServer(app)

// eslint-disable-next-line no-unused-vars
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: config.corsOrigins,
    credentials: true,
  },
})

httpServer.listen(config.port, () => {
  console.log(`[api] listening on port ${config.port} (${config.nodeEnv})`)
})
