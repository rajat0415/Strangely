/** A single segment inside a SegmentedGroup (see below). Visually matches the
 * pill-style toggle buttons from the design reference (scope-btn / gender-btn). */
export function RadioCard({ selected, onSelect, icon: Icon, label, className = '' }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={[
        'flex items-center justify-center gap-2 py-2 px-3 rounded-sm transition-colors',
        'duration-state-change ease-out cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary',
        selected
          ? 'bg-light-primary text-light-on-primary'
          : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-lowest',
        className,
      ].join(' ')}
    >
      {Icon ? <Icon size={16} aria-hidden="true" /> : null}
      <span className="font-label text-label-lg">{label}</span>
    </button>
  )
}

export function SegmentedGroup({ label, children }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-2 p-1 rounded bg-light-surface-container-low border border-light-surface-container-highest"
      style={{ gridTemplateColumns: `repeat(${Array.isArray(children) ? children.length : 1}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  )
}
