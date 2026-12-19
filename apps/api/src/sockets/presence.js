let onlineCount = 0

/** Tracks concurrent Socket.IO connections and broadcasts the live count.
 * Presence-only: no session/auth is attached to these sockets yet (Phase 3). */
export function registerPresenceHandlers(io) {
  io.on('connection', (socket) => {
    onlineCount += 1
    io.emit('presence:count', onlineCount)

    // `presence:count` above is a push, broadcast only to sockets already
    // listening at that instant — a client whose UI mounts its listener
    // afterwards (the common case, since it connects well before its React
    // tree renders) would otherwise see nothing until the *next* connect/
    // disconnect anywhere on the server. This lets it ask for the current
    // value directly instead of waiting on that.
    socket.on('presence:count:get', (_payload, ack) => {
      if (typeof ack === 'function') ack(onlineCount)
    })

    socket.on('disconnect', () => {
      onlineCount = Math.max(0, onlineCount - 1)
      io.emit('presence:count', onlineCount)
    })
  })
}
