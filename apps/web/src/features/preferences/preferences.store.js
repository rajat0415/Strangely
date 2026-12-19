import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { COUNTRIES } from '@anonymous-chat/shared'

export { COUNTRIES }

// Persisted to localStorage so a page refresh doesn't lose the user's
// gender/location selections (see docs/architecture.md). Only these four
// plain fields are ever written — never chat messages, session tokens, or
// anything else sensitive.
export const usePreferencesStore = create(
  persist(
    (set) => ({
      selfGender: null, // 'man' | 'woman' | 'other' — null until the user picks one
      gender: 'everyone', // 'everyone' | 'men' | 'women' (who they want to meet)
      locationScope: 'worldwide', // 'worldwide' | 'same_country'
      country: COUNTRIES[0].code,

      setSelfGender: (selfGender) => set({ selfGender }),
      setGender: (gender) => set({ gender }),
      setLocationScope: (locationScope) => set({ locationScope }),
      setCountry: (country) => set({ country }),
    }),
    {
      name: 'strangely-preferences',
      partialize: (state) => ({
        selfGender: state.selfGender,
        gender: state.gender,
        locationScope: state.locationScope,
        country: state.country,
      }),
    }
  )
)
