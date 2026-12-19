/** A single segment inside a SegmentedGroup (see below). Matches the design
 * reference's scope-btn / self-gender-btn / gender-btn exactly: a tonal fill
 * + primary-colored border when selected (not a solid-filled pill), plus a
 * trailing dot indicator that's filled when selected and just an outline
 * otherwise. */
export function RadioCard({ selected, onSelect, icon: Icon, label, className = '' }) {
  const dot = (
    <span
      aria-hidden="true"
      className={[
        'w-2 h-2 rounded-full shrink-0',
        selected ? 'bg-light-primary' : 'border border-light-outline',
      ].join(' ')}
    />
  )

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={[
        'flex items-center gap-2 py-2.5 px-3 rounded-md border transition-colors',
        'duration-state-change ease-out cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary',
        Icon ? 'justify-between' : 'justify-center',
        selected
          ? 'bg-light-secondary-container text-light-on-secondary-container border-light-primary'
          : 'bg-light-surface-container-low text-light-on-surface-variant border-transparent hover:border-light-outline-variant hover:text-light-on-surface',
        className,
      ].join(' ')}
    >
      {Icon ? (
        <>
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Icon size={16} className={['shrink-0', selected ? 'text-light-primary' : ''].join(' ')} aria-hidden="true" />
            <span className="font-label text-label-lg truncate">{label}</span>
          </span>
          {dot}
        </>
      ) : (
        <>
          {dot}
          <span className="font-label text-label-lg">{label}</span>
        </>
      )}
    </button>
  )
}

export function SegmentedGroup({ label, children }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-2.5"
      style={{ gridTemplateColumns: `repeat(${Array.isArray(children) ? children.length : 1}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  )
}
