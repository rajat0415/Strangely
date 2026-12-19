import { create } from 'zustand'
import { COUNTRIES } from '@anonymous-chat/shared'

export { COUNTRIES }

export const usePreferencesStore = create((set) => ({
  selfGender: null, // 'man' | 'woman' | 'other' — null until the user picks one
  gender: 'everyone', // 'everyone' | 'men' | 'women' (who they want to meet)
  locationScope: 'worldwide', // 'worldwide' | 'same_country'
  country: COUNTRIES[0].code,

  setSelfGender: (selfGender) => set({ selfGender }),
  setGender: (gender) => set({ gender }),
  setLocationScope: (locationScope) => set({ locationScope }),
  setCountry: (country) => set({ country }),
}))
