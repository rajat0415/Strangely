import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

function formatElapsed(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

/** Desktop-only brand bar showing how long the current room has been active.
 * Uses the room's server-assigned `createdAt` (not a client-side timer start)
 * so the duration is correct even right after a refresh recovers the room. */
export function SessionBar({ roomCreatedAt }) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(intervalId)
  }, [])

  const elapsed = roomCreatedAt ? now - roomCreatedAt : 0

  return (
    <header className="hidden sm:block w-full border-b border-light-surface-container-highest bg-light-surface">
      <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-light-primary shrink-0">
            <rect x="2" y="2" width="20" height="20" rx="6" stroke="currentColor" strokeWidth="1.75" />
            <circle cx="12" cy="12" r="3.5" fill="currentColor" />
          </svg>
          <span className="font-title text-title-md text-light-on-surface">Strangely</span>
        </Link>
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          Session active · {formatElapsed(elapsed)}
        </span>
      </div>
    </header>
  )
}
