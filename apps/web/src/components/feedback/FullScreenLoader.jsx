export function FullScreenLoader({ label = 'Loading Strangely…' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4" role="status">
      <div className="relative w-12 h-12 flex items-center justify-center" aria-hidden="true">
        <span className="ripple-ring absolute inset-0 rounded-full border border-light-primary" />
        <span className="relative w-6 h-6 rounded-full bg-light-secondary-container border border-light-outline-variant" />
      </div>
      <span className="font-label text-label-md text-light-on-surface-variant">{label}</span>
    </div>
  )
}
