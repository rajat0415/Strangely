import { Router } from 'express'
import rateLimit from 'express-rate-limit'

import { config } from '../../config/index.js'
import { requireCustomHeader } from '../../middleware/csrfGuard.js'
import { requireSession } from '../../middleware/attachSession.js'
import { getIO } from '../../sockets/ioRegistry.js'
import { disconnectSessionSockets } from '../../sockets/auth.js'
import { getClientIp } from '../../infrastructure/geo/clientIp.js'
import { resolveCountryFromIp } from '../../infrastructure/geo/geolocate.js'
import { clearSessionCookie, setSessionCookie } from './session.cookie.js'
import { createSession, endSession, renewSession } from './session.service.js'

export const sessionRouter = Router()

const initRateLimiter = rateLimit({
  windowMs: config.sessionInitRateLimitWindowMs,
  max: config.sessionInitRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many session requests, please try again later' },
})

sessionRouter.post('/init', initRateLimiter, requireCustomHeader, async (req, res, next) => {
  try {
    if (req.session) {
      const expiresAt = (await renewSession(req.session.sessionId)) ?? req.session.expiresAt
      res.json({
        status: 'restored',
        sessionRef: req.session.sessionId,
        createdAt: req.session.createdAt,
        expiresAt,
      })
      return
    }

    // The visitor's IP is read here only to resolve a country, and is
    // never stored, logged, or returned in any response — see
    // getClientIp/resolveCountryFromIp.
    const country = resolveCountryFromIp(getClientIp(req))
    const session = await createSession(country)
    setSessionCookie(res, session.token)
    res.status(201).json({
      status: 'created',
      sessionRef: session.sessionId,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    })
  } catch (err) {
    next(err)
  }
})

sessionRouter.get('/me', requireSession, (req, res) => {
  res.json({
    status: 'active',
    sessionRef: req.session.sessionId,
    createdAt: req.session.createdAt,
    expiresAt: req.session.expiresAt,
  })
})

sessionRouter.post('/end', requireCustomHeader, requireSession, async (req, res, next) => {
  try {
    const { sessionId } = req.session
    await endSession(sessionId)
    clearSessionCookie(res)
    disconnectSessionSockets(getIO(), sessionId)
    res.json({ status: 'ended' })
  } catch (err) {
    next(err)
  }
})
