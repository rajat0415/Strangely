import { parse as parseCookie } from 'cookie'

import { config } from '../config/index.js'
import { validateToken } from '../modules/session/session.service.js'

/**
 * A socket is only "authenticated" once this middleware has validated its
 * session cookie against Redis — connecting alone proves nothing. Every
 * authenticated socket joins a per-session room so a revoked session can
 * be disconnected immediately (see disconnectSessionSockets).
 */
export function socketAuthMiddleware() {
  return async (socket, next) => {
    try {
      const rawCookie = socket.handshake.headers.cookie
      const cookies = rawCookie ? parseCookie(rawCookie) : {}
      const token = cookies[config.sessionCookieName]
      const session = token ? await validateToken(token) : null

      if (!session) {
        next(new Error('UNAUTHORIZED'))
        return
      }

      socket.data.session = session
      socket.join(`session:${session.sessionId}`)
      next()
    } catch {
      next(new Error('UNAUTHORIZED'))
    }
  }
}

export function disconnectSessionSockets(io, sessionId) {
  io.in(`session:${sessionId}`).disconnectSockets(true)
}
