/** Concentric ripple indicator used on the searching screen, matching the
 * `.ripple-ring` animation from design-reference/searching_screen.html. */
export function LoadingIndicator() {
  return (
    <div className="relative w-28 h-28 flex items-center justify-center" aria-hidden="true">
      <span className="ripple-ring absolute inset-0 rounded-full border border-light-primary" />
      <span className="ripple-ring-delayed absolute inset-0 rounded-full border border-light-primary" />
      <span className="relative w-14 h-14 rounded-full bg-light-secondary-container border border-light-outline-variant flex items-center justify-center">
        <span className="w-3.5 h-3.5 rounded-full bg-light-primary" />
      </span>
    </div>
  )
}
