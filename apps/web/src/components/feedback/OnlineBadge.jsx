import { usePresenceCount } from '../../hooks/usePresenceCount.js'

/** Live count of concurrently connected clients, from the `presence:count`
 * Socket.IO event (see apps/api/src/sockets/presence.js). Not a count of
 * active matchmaking searches — just sockets currently open to the server. */
export function OnlineBadge() {
  const count = usePresenceCount()

  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low text-light-on-surface-variant border border-light-surface-container-highest"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
      <span className="font-label text-label-sm tabular-nums">
        {count === null ? '…' : count.toLocaleString()} online
      </span>
    </span>
  )
}
