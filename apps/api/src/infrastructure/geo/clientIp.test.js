import { describe, expect, it } from 'vitest'

import { getClientIp } from './clientIp.js'

function reqWithIp(ip) {
  return { ip }
}

describe('getClientIp', () => {
  it('returns a public IPv4 address as-is', () => {
    expect(getClientIp(reqWithIp('8.8.8.8'))).toBe('8.8.8.8')
  })

  it('returns a public IPv6 address as-is', () => {
    expect(getClientIp(reqWithIp('2606:4700:4700::1111'))).toBe('2606:4700:4700::1111')
  })

  it('rejects a missing IP', () => {
    expect(getClientIp(reqWithIp(undefined))).toBeNull()
    expect(getClientIp(reqWithIp(null))).toBeNull()
    expect(getClientIp(reqWithIp(''))).toBeNull()
  })

  it('rejects a syntactically invalid value', () => {
    expect(getClientIp(reqWithIp('not-an-ip'))).toBeNull()
  })

  it('rejects IPv4 loopback and private ranges', () => {
    expect(getClientIp(reqWithIp('127.0.0.1'))).toBeNull()
    expect(getClientIp(reqWithIp('10.0.0.5'))).toBeNull()
    expect(getClientIp(reqWithIp('172.16.0.1'))).toBeNull()
    expect(getClientIp(reqWithIp('172.31.255.255'))).toBeNull()
    expect(getClientIp(reqWithIp('192.168.1.1'))).toBeNull()
    expect(getClientIp(reqWithIp('169.254.1.1'))).toBeNull()
  })

  it('does not reject a public address that merely resembles a private prefix', () => {
    // 172.32.x.x is outside the 172.16.0.0/12 private block (ends at 172.31.x.x).
    expect(getClientIp(reqWithIp('172.32.0.1'))).toBe('172.32.0.1')
  })

  it('rejects IPv6 loopback, unique-local, and link-local ranges', () => {
    expect(getClientIp(reqWithIp('::1'))).toBeNull()
    expect(getClientIp(reqWithIp('fc00::1'))).toBeNull()
    expect(getClientIp(reqWithIp('fd12:3456::1'))).toBeNull()
    expect(getClientIp(reqWithIp('fe80::1'))).toBeNull()
  })

  it('unwraps an IPv4-mapped IPv6 address and applies the same rules', () => {
    expect(getClientIp(reqWithIp('::ffff:127.0.0.1'))).toBeNull()
    expect(getClientIp(reqWithIp('::ffff:8.8.8.8'))).toBe('::ffff:8.8.8.8')
  })
})
