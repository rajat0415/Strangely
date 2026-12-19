import { describe, expect, it, vi } from 'vitest'

import { resolveCountryFromIp } from './geolocate.js'

// Stable, well-known fixtures independent of whoever runs the test suite —
// never the developer's own IP (geoip-lite's bundled DB, verified directly
// against the installed package version).
const KNOWN_US_IP = '8.8.8.8'
const KNOWN_IN_IP = '49.36.0.1'

describe('resolveCountryFromIp', () => {
  it('resolves a known US IP to US', () => {
    expect(resolveCountryFromIp(KNOWN_US_IP)).toBe('US')
  })

  it('resolves a known Indian IP to IN', () => {
    expect(resolveCountryFromIp(KNOWN_IN_IP)).toBe('IN')
  })

  it('returns null for a missing IP', () => {
    expect(resolveCountryFromIp(null)).toBeNull()
    expect(resolveCountryFromIp(undefined)).toBeNull()
    expect(resolveCountryFromIp('')).toBeNull()
  })

  it('returns null, never a hardcoded fallback, when the provider has no match', async () => {
    vi.resetModules()
    vi.doMock('geoip-lite', () => ({ default: { lookup: () => null } }))
    const { resolveCountryFromIp: resolveWithNoMatch } = await import('./geolocate.js')
    expect(resolveWithNoMatch('203.0.113.1')).toBeNull()
    vi.doUnmock('geoip-lite')
    vi.resetModules()
  })

  it('returns null when the provider throws', async () => {
    vi.resetModules()
    vi.doMock('geoip-lite', () => ({
      default: {
        lookup: () => {
          throw new Error('corrupt database')
        },
      },
    }))
    const { resolveCountryFromIp: resolveWithThrow } = await import('./geolocate.js')
    expect(resolveWithThrow(KNOWN_US_IP)).toBeNull()
    vi.doUnmock('geoip-lite')
    vi.resetModules()
  })

  it('resolves a country outside the frontend\'s curated dropdown list (e.g. India)', () => {
    // COUNTRIES/COUNTRY_CODES in @anonymous-chat/shared is a small curated
    // subset for the "same country" UI dropdown, not a real-world
    // allowlist — geolocation must work for every real ISO country.
    expect(resolveCountryFromIp(KNOWN_IN_IP)).toBe('IN')
  })

  it('returns null for a malformed (non ISO-3166 alpha-2) provider response', async () => {
    vi.resetModules()
    vi.doMock('geoip-lite', () => ({ default: { lookup: () => ({ country: 'invalid' }) } }))
    const { resolveCountryFromIp: resolveWithMalformed } = await import('./geolocate.js')
    expect(resolveWithMalformed(KNOWN_US_IP)).toBeNull()
    vi.doUnmock('geoip-lite')
    vi.resetModules()
  })
})
