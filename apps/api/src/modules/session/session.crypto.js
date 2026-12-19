import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

import { config } from '../../config/index.js'

/** 128-bit, hex-encoded — used as the Redis key and is not secret by itself. */
export function generateSessionId() {
  return randomBytes(16).toString('hex')
}

/** 256-bit, URL-safe — the actual bearer credential. Only ever leaves the
 * server inside the HttpOnly cookie; Redis stores a hash of this, never the
 * value itself. */
export function generateSessionSecret() {
  return randomBytes(32).toString('base64url')
}

/** HMAC rather than a plain hash so a leaked Redis dump alone cannot be
 * replayed against a different deployment's pepper. */
export function hashSecret(secret) {
  return createHmac('sha256', config.sessionSecretPepper).update(secret).digest('hex')
}

export function secretMatches(secret, storedHash) {
  const candidate = Buffer.from(hashSecret(secret), 'hex')
  const stored = Buffer.from(storedHash, 'hex')
  if (candidate.length !== stored.length) return false
  return timingSafeEqual(candidate, stored)
}
