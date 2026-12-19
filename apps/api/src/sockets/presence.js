let onlineCount = 0

/** Tracks concurrent Socket.IO connections and broadcasts the live count.
 * Presence-only: no session/auth is attached to these sockets yet (Phase 3). */
export function registerPresenceHandlers(io) {
  io.on('connection', (socket) => {
    onlineCount += 1
    io.emit('presence:count', onlineCount)

    socket.on('disconnect', () => {
      onlineCount = Math.max(0, onlineCount - 1)
      io.emit('presence:count', onlineCount)
    })
  })
}
