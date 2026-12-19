import { config } from '../config/index.js'
import { validateToken } from '../modules/session/session.service.js'

/** Populates req.session (or null) from the session cookie, on every
 * request. Never trusts any session identifier from the request body,
 * query string, or headers — only the HttpOnly cookie. */
export async function attachSession(req, _res, next) {
  try {
    const token = req.cookies?.[config.sessionCookieName]
    req.session = token ? await validateToken(token) : null
    next()
  } catch (err) {
    next(err)
  }
}

export function requireSession(req, res, next) {
  if (!req.session) {
    return res.status(401).json({ error: 'No active session' })
  }
  next()
}
