import { isIP } from 'node:net'

// RFC 1918 / RFC 4193 / loopback / link-local ranges. Geolocating any of
// these would always resolve to nothing meaningful (or, worse, to whatever
// Render's internal network happens to look like) — never worth querying.
const PRIVATE_V4_PATTERNS = [
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^0\./,
]

function isPrivateOrLoopbackIp(ip) {
  if (ip === '::1') return true

  // IPv4-mapped IPv6 (e.g. "::ffff:10.0.0.1") — unwrap and re-check as v4.
  if (ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) {
    return isPrivateOrLoopbackIp(ip.slice(7))
  }

  if (isIP(ip) === 4) {
    return PRIVATE_V4_PATTERNS.some((pattern) => pattern.test(ip))
  }

  if (isIP(ip) === 6) {
    const lower = ip.toLowerCase()
    // fc00::/7 (unique local) and fe80::/10 (link-local).
    return /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower)
  }

  return true
}

/**
 * Returns the real visitor IP for this request, or null if none can be
 * trusted. Depends entirely on Express's `trust proxy` setting (see
 * app.js) having already resolved `req.ip` from Render's single reverse-
 * proxy hop — this never reads X-Forwarded-For itself, so a client cannot
 * spoof its own IP by sending a forged copy of that header.
 */
export function getClientIp(req) {
  const ip = req.ip
  if (!ip || !isIP(ip)) return null
  if (isPrivateOrLoopbackIp(ip)) return null
  return ip
}
