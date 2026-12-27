import { useEffect, useState } from 'react'

import { FullScreenLoader } from '../components/feedback/FullScreenLoader.jsx'
import { SessionErrorScreen } from '../components/feedback/SessionErrorScreen.jsx'
import { useSessionStore } from '../features/session/session.store.js'
import { useMatchmakingStore } from '../features/matchmaking/matchmaking.store.js'
import { socket } from '../lib/socket.js'

/** Initializes the anonymous session once on mount, then gates rendering
 * of the rest of the app on that session being ready. The Socket.IO
 * connection is only opened once a session cookie exists, since the
 * server now rejects unauthenticated sockets (Phase 3). Once connected, it
 * also runs a one-time matchmaking recovery query (see
 * matchmaking.store.js's recover()) so a page refresh restores whatever
 * the session was actually doing server-side, instead of every route
 * mounting against an assumed-idle store. */
export function SessionGate({ children }) {
  const status = useSessionStore((s) => s.status)
  const error = useSessionStore((s) => s.error)
  const init = useSessionStore((s) => s.init)
  const retry = useSessionStore((s) => s.retry)
  const recover = useMatchmakingStore((s) => s.recover)
  const [recovered, setRecovered] = useState(false)
  const [connectError, setConnectError] = useState(null)

  useEffect(() => {
    init()
  }, [init])

  useEffect(() => {
    if (status !== 'ready') {
      setRecovered(false)
      return undefined
    }

    let active = true
    setConnectError(null)

    function handleConnect() {
      recover().finally(() => {
        if (active) setRecovered(true)
      })
    }

    function handleConnectError(err) {
      if (active) setConnectError(err.message || 'Could not connect')
    }

    if (socket.connected) {
      handleConnect()
    } else {
      socket.once('connect', handleConnect)
      socket.on('connect_error', handleConnectError)
      socket.connect()
    }

    return () => {
      active = false
      socket.off('connect', handleConnect)
      socket.off('connect_error', handleConnectError)
      socket.disconnect()
    }
  }, [status, recover])

  if (status === 'idle' || status === 'loading') {
    return <FullScreenLoader />
  }

  if (status === 'error') {
    return <SessionErrorScreen onRetry={retry} error={error} />
  }

  if (connectError) {
    return (
      <SessionErrorScreen
        onRetry={() => {
          setConnectError(null)
          retry()
        }}
        error={connectError}
      />
    )
  }

  if (!recovered) {
    return <FullScreenLoader />
  }

  return children
}
