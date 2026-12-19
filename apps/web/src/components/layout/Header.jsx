import { Link } from 'react-router-dom'

export function Header({ right = null }) {
  return (
    <header className="w-full border-b border-light-surface-container-highest bg-light-surface">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-light-primary shrink-0"
          >
            <rect x="2" y="2" width="20" height="20" rx="6" stroke="currentColor" strokeWidth="1.75" />
            <circle cx="12" cy="12" r="3.5" fill="currentColor" />
          </svg>
          <span className="font-title text-title-lg text-light-on-surface">Strangely</span>
        </Link>
        {right}
      </div>
    </header>
  )
}
