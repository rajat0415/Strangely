import { beforeEach, describe, expect, it } from 'vitest'

import { usePreferencesStore } from './preferences.store.js'

const STORAGE_KEY = 'strangely-preferences'

describe('preferences.store', () => {
  beforeEach(() => {
    localStorage.clear()
    usePreferencesStore.setState({
      selfGender: null,
      gender: 'everyone',
      locationScope: 'worldwide',
      country: 'US',
    })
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

  describe('persistence across refresh', () => {
    it('persists selected gender/location preferences to localStorage', () => {
      usePreferencesStore.getState().setSelfGender('woman')
      usePreferencesStore.getState().setGender('men')
      usePreferencesStore.getState().setLocationScope('same_country')
      usePreferencesStore.getState().setCountry('JP')

      const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY))
      expect(persisted.state).toEqual({
        selfGender: 'woman',
        gender: 'men',
        locationScope: 'same_country',
        country: 'JP',
      })
    })

    it('restores persisted preferences on rehydration (simulated reload)', async () => {
      usePreferencesStore.getState().setSelfGender('man')
      usePreferencesStore.getState().setGender('women')
      usePreferencesStore.getState().setLocationScope('same_country')
      usePreferencesStore.getState().setCountry('GB')

      // The persisted-on-disk copy, as it would still be after a real page
      // reload destroys the JS context (and with it, the in-memory state
      // below) but leaves localStorage untouched.
      const onDisk = localStorage.getItem(STORAGE_KEY)

      // Simulate "losing" in-memory state the way a real page refresh does.
      // This also re-triggers persist's own write-through, so restore the
      // on-disk copy afterward — a live setState() call is not itself a
      // reload and must not get to overwrite what was already saved.
      usePreferencesStore.setState({
        selfGender: null,
        gender: 'everyone',
        locationScope: 'worldwide',
        country: 'US',
      })
      localStorage.setItem(STORAGE_KEY, onDisk)

      await usePreferencesStore.persist.rehydrate()

      const state = usePreferencesStore.getState()
      expect(state.selfGender).toBe('man')
      expect(state.gender).toBe('women')
      expect(state.locationScope).toBe('same_country')
      expect(state.country).toBe('GB')
    })

    it('never persists functions (setters), only the plain preference fields', () => {
      usePreferencesStore.getState().setGender('men')

      const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY))
      expect(Object.keys(persisted.state).sort()).toEqual([
        'country',
        'gender',
        'locationScope',
        'selfGender',
      ])
    })
  })
})
