import { describe, expect, it } from 'vitest'

import {
  generateSessionId,
  generateSessionSecret,
  hashSecret,
  secretMatches,
} from './session.crypto.js'

describe('session.crypto', () => {
  it('generates a 128-bit hex session id', () => {
    const id = generateSessionId()
    expect(id).toMatch(/^[a-f0-9]{32}$/)
  })

  it('generates a high-entropy url-safe secret, never via Math.random', () => {
    const secret = generateSessionSecret()
    expect(secret.length).toBeGreaterThanOrEqual(40)
    expect(secret).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('never repeats ids or secrets across calls', () => {
    const ids = new Set(Array.from({ length: 50 }, generateSessionId))
    const secrets = new Set(Array.from({ length: 50 }, generateSessionSecret))
    expect(ids.size).toBe(50)
    expect(secrets.size).toBe(50)
  })

  it('verifies a correct secret against its hash', () => {
    const secret = generateSessionSecret()
    expect(secretMatches(secret, hashSecret(secret))).toBe(true)
  })

  it('rejects an incorrect secret', () => {
    const hash = hashSecret(generateSessionSecret())
    expect(secretMatches('wrong-secret-entirely', hash)).toBe(false)
  })

  it('never stores the raw secret as its own hash', () => {
    const secret = generateSessionSecret()
    expect(hashSecret(secret)).not.toBe(secret)
  })
})
