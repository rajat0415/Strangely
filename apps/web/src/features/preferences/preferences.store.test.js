import { beforeEach, describe, expect, it } from 'vitest'

import { usePreferencesStore } from './preferences.store.js'

describe('preferences.store', () => {
  beforeEach(() => {
    usePreferencesStore.setState({ gender: 'everyone', locationScope: 'worldwide', country: 'US' })
  })

  it('defaults to a quick-start configuration', () => {
    const state = usePreferencesStore.getState()
    expect(state.gender).toBe('everyone')
    expect(state.locationScope).toBe('worldwide')
  })

  it('updates gender preference', () => {
    usePreferencesStore.getState().setGender('women')
    expect(usePreferencesStore.getState().gender).toBe('women')
  })

  it('updates location scope and country independently', () => {
    usePreferencesStore.getState().setLocationScope('same_country')
    usePreferencesStore.getState().setCountry('JP')

    const state = usePreferencesStore.getState()
    expect(state.locationScope).toBe('same_country')
    expect(state.country).toBe('JP')
  })
})
