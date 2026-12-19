import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'

import { config } from './config/index.js'
import { healthRouter } from './modules/health/health.routes.js'
import { sessionRouter } from './modules/session/session.routes.js'
import { attachSession } from './middleware/attachSession.js'
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js'

export function createApp() {
  const app = express()

  // Render puts exactly one reverse proxy hop in front of this process, so
  // trusting 1 hop makes Express read the real client IP from the single
  // X-Forwarded-For entry Render itself appends, rather than trusting an
  // arbitrary chain a client could forge. See docs/security.md.
  app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
    })
  )
  app.use(express.json({ limit: '10kb' }))
  app.use(cookieParser())
  app.use(attachSession)

  app.use('/api/health', healthRouter)
  app.use('/api/session', sessionRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
