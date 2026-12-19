import { Globe, MapPin } from 'lucide-react'

import { RadioCard, SegmentedGroup } from '../../../components/ui/RadioCard.jsx'
import { COUNTRIES, usePreferencesStore } from '../preferences.store.js'

export function LocationPreference() {
  const locationScope = usePreferencesStore((s) => s.locationScope)
  const country = usePreferencesStore((s) => s.country)
  const setLocationScope = usePreferencesStore((s) => s.setLocationScope)
  const setCountry = usePreferencesStore((s) => s.setCountry)

  const isSpecific = locationScope === 'same_country'

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-light-on-surface">Country</span>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Who you connect with
        </span>
      </div>

      <SegmentedGroup label="Country scope">
        <RadioCard
          selected={!isSpecific}
          onSelect={() => setLocationScope('worldwide')}
          icon={Globe}
          label="Worldwide"
        />
        <RadioCard
          selected={isSpecific}
          onSelect={() => setLocationScope('same_country')}
          icon={MapPin}
          label="Specific country"
        />
      </SegmentedGroup>

      {isSpecific ? (
        <div className="pt-1">
          <label htmlFor="country-select" className="sr-only">
            Choose a country
          </label>
          <select
            id="country-select"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  )
}
