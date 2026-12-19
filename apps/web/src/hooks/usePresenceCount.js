import { useEffect, useState } from 'react'

import { socket } from '../lib/socket.js'

/** Live count of concurrently connected clients, pushed by the server over
 * the `presence:count` socket event. Returns null until the first value
 * arrives so callers can render a loading state instead of a fake number. */
export function usePresenceCount() {
  const [count, setCount] = useState(null)

  useEffect(() => {
    function handleCount(value) {
      setCount(value)
    }

    socket.on('presence:count', handleCount)
    return () => {
      socket.off('presence:count', handleCount)
    }
  }, [])

  return count
}
