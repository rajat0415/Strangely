import { config } from '../../config/index.js'

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: config.sessionCookieSecure,
    sameSite: config.sessionCookieSameSite,
    domain: config.sessionCookieDomain || undefined,
    path: '/',
    maxAge: config.sessionTtlSeconds * 1000,
  }
}

export function setSessionCookie(res, token) {
  res.cookie(config.sessionCookieName, token, sessionCookieOptions())
}

export function clearSessionCookie(res) {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions()
  res.clearCookie(config.sessionCookieName, options)
}
