import { useEffect, useState } from 'react'

import { socket } from '../lib/socket.js'

/** Live count of concurrently connected clients. Combines the server's
 * `presence:count` push (for live updates while mounted) with an explicit
 * `presence:count:get` request on mount — the push alone would miss the
 * value broadcast at connection time, since that happens before this
 * component's listener exists. Returns null only for the brief instant
 * before that request's ack arrives, so callers never have to render a
 * placeholder in place of a real number. */
export function usePresenceCount() {
  const [count, setCount] = useState(null)

  useEffect(() => {
    function handleCount(value) {
      setCount(value)
    }

    socket.emit('presence:count:get', {}, (value) => {
      if (typeof value === 'number') setCount(value)
    })

    socket.on('presence:count', handleCount)
    return () => {
      socket.off('presence:count', handleCount)
    }
  }, [])

  return count
}
