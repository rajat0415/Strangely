import { useEffect } from 'react'

import { FullScreenLoader } from '../components/feedback/FullScreenLoader.jsx'
import { SessionErrorScreen } from '../components/feedback/SessionErrorScreen.jsx'
import { useSessionStore } from '../features/session/session.store.js'
import { socket } from '../lib/socket.js'

/** Initializes the anonymous session once on mount, then gates rendering
 * of the rest of the app on that session being ready. The Socket.IO
 * connection is only opened once a session cookie exists, since the
 * server now rejects unauthenticated sockets (Phase 3). */
export function SessionGate({ children }) {
  const status = useSessionStore((s) => s.status)
  const error = useSessionStore((s) => s.error)
  const init = useSessionStore((s) => s.init)
  const retry = useSessionStore((s) => s.retry)

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    if (status !== 'ready') return undefined

    socket.connect()
    return () => {
      socket.disconnect()
    }
  }, [status])

  if (status === 'idle' || status === 'loading') {
    return <FullScreenLoader />
  }

  if (status === 'error') {
    return <SessionErrorScreen onRetry={retry} error={error} />
  }

  return children
}
