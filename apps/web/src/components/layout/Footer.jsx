import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="w-full border-t border-light-surface-container-highest bg-light-surface">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Strangely · Ephemeral global chat
        </span>
        <div className="flex items-center gap-5">
          <Link
            to="/privacy"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Privacy
          </Link>
          <Link
            to="/guidelines"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Guidelines
          </Link>
          <Link
            to="/terms"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Terms
          </Link>
        </div>
      </div>
    </footer>
  )
}
