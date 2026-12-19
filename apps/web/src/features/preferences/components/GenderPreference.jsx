import { RadioCard, SegmentedGroup } from '../../../components/ui/RadioCard.jsx'
import { usePreferencesStore } from '../preferences.store.js'

const OPTIONS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'men', label: 'Men' },
  { value: 'women', label: 'Women' },
]

export function GenderPreference() {
  const gender = usePreferencesStore((s) => s.gender)
  const setGender = usePreferencesStore((s) => s.setGender)

  return (
    <div className="flex flex-col gap-2.5">
      <span className="font-label text-label-md text-light-on-surface">Gender preference</span>
      <SegmentedGroup label="Gender preference">
        {OPTIONS.map((option) => (
          <RadioCard
            key={option.value}
            selected={gender === option.value}
            onSelect={() => setGender(option.value)}
            label={option.label}
          />
        ))}
      </SegmentedGroup>
    </div>
  )
}
