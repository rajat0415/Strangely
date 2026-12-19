import { describe, expect, it } from 'vitest'

import {
  isGenderCompatible,
  isLocationCompatible,
  isPreferenceCompatible,
  isSelfMatch,
  pairKey,
} from './matching.rules.js'

const base = { locationScope: 'worldwide', country: 'US' }

describe('isGenderCompatible', () => {
  it('matches a man wanting women with a woman wanting men (brief example 1)', () => {
    const a = { ...base, sessionId: 'a', gender: 'man', wants: 'women' }
    const b = { ...base, sessionId: 'b', gender: 'woman', wants: 'men' }
    expect(isGenderCompatible(a, b)).toBe(true)
  })

  it('rejects a man wanting women matched with a woman wanting women (brief example 2)', () => {
    const a = { ...base, sessionId: 'a', gender: 'man', wants: 'women' }
    const b = { ...base, sessionId: 'b', gender: 'woman', wants: 'women' }
    expect(isGenderCompatible(a, b)).toBe(false)
  })

  it('"everyone" accepts any declared gender', () => {
    const a = { ...base, sessionId: 'a', gender: 'other', wants: 'everyone' }
    const b = { ...base, sessionId: 'b', gender: 'man', wants: 'everyone' }
    expect(isGenderCompatible(a, b)).toBe(true)
  })

  it('"men"/"women" preferences never accept a self-gender of "other"', () => {
    const menSeeker = { ...base, sessionId: 'a', gender: 'other', wants: 'everyone' }
    const other = { ...base, sessionId: 'b', gender: 'other', wants: 'men' }
    expect(isGenderCompatible(menSeeker, other)).toBe(false)
  })

  it('requires mutual acceptance, not just one-directional', () => {
    // A wants women and is accepted by B, but B wants men and A is a woman.
    const a = { ...base, sessionId: 'a', gender: 'woman', wants: 'women' }
    const b = { ...base, sessionId: 'b', gender: 'woman', wants: 'men' }
    expect(isGenderCompatible(a, b)).toBe(false)
  })
})

describe('isLocationCompatible', () => {
  it('allows different countries when both are worldwide', () => {
    const a = { locationScope: 'worldwide', country: 'IN' }
    const b = { locationScope: 'worldwide', country: 'US' }
    expect(isLocationCompatible(a, b)).toBe(true)
  })

  it('requires the same country when either selects same_country', () => {
    const a = { locationScope: 'same_country', country: 'US' }
    const b = { locationScope: 'worldwide', country: 'US' }
    expect(isLocationCompatible(a, b)).toBe(true)

    const c = { locationScope: 'worldwide', country: 'GB' }
    expect(isLocationCompatible(a, c)).toBe(false)
  })

  it('requires the same country when both select same_country', () => {
    const a = { locationScope: 'same_country', country: 'US' }
    const b = { locationScope: 'same_country', country: 'US' }
    const c = { locationScope: 'same_country', country: 'GB' }
    expect(isLocationCompatible(a, b)).toBe(true)
    expect(isLocationCompatible(a, c)).toBe(false)
  })
})

describe('isSelfMatch / isPreferenceCompatible', () => {
  it('never matches a session with itself', () => {
    const a = { ...base, sessionId: 'same', gender: 'man', wants: 'everyone' }
    const b = { ...base, sessionId: 'same', gender: 'man', wants: 'everyone' }
    expect(isSelfMatch(a, b)).toBe(true)
    expect(isPreferenceCompatible(a, b)).toBe(false)
  })

  it('combines gender and location checks', () => {
    const a = { sessionId: 'a', gender: 'man', wants: 'women', locationScope: 'same_country', country: 'US' }
    const b = { sessionId: 'b', gender: 'woman', wants: 'men', locationScope: 'worldwide', country: 'GB' }
    expect(isPreferenceCompatible(a, b)).toBe(false) // gender OK, location fails
  })
})

describe('pairKey', () => {
  it('is symmetric regardless of argument order', () => {
    expect(pairKey('abc', 'xyz')).toBe(pairKey('xyz', 'abc'))
  })

  it('produces a deterministic, colon-joined key', () => {
    expect(pairKey('a', 'b')).toBe('a:b')
    expect(pairKey('b', 'a')).toBe('a:b')
  })
})
