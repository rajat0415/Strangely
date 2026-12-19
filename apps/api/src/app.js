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
