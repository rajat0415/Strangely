import { RadioCard, SegmentedGroup } from '../../../components/ui/RadioCard.jsx'
import { usePreferencesStore } from '../preferences.store.js'

const OPTIONS = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
  { value: 'other', label: 'Other' },
]

/** Required before gender-filtered matchmaking can start — the server
 * needs each side's actual declared gender to check mutual preference
 * compatibility, not just what they're looking for. Never defaulted; the
 * user must make an explicit choice. */
export function SelfGenderPreference() {
  const selfGender = usePreferencesStore((s) => s.selfGender)
  const setSelfGender = usePreferencesStore((s) => s.setSelfGender)

  return (
    <div className="flex flex-col gap-2.5">
      <span className="font-label text-label-md text-light-on-surface">I am</span>
      <SegmentedGroup label="Your gender">
        {OPTIONS.map((option) => (
          <RadioCard
            key={option.value}
            selected={selfGender === option.value}
            onSelect={() => setSelfGender(option.value)}
            label={option.label}
          />
        ))}
      </SegmentedGroup>
    </div>
  )
}
