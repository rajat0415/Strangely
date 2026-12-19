import { usePresenceCount } from '../../hooks/usePresenceCount.js'

/** Live count of concurrently connected clients, from the `presence:count`
 * Socket.IO event (see apps/api/src/sockets/presence.js). Not a count of
 * active matchmaking searches — just sockets currently open to the server. */
export function OnlineBadge() {
  const count = usePresenceCount()

  // Render nothing rather than a placeholder like "…" — the badge should
  // only ever show a real number, never a stand-in for one.
  if (count === null) return null

  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low text-light-on-surface-variant border border-light-surface-container-highest"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
      <span className="font-label text-label-sm tabular-nums">{count.toLocaleString()} online</span>
    </span>
  )
}
