import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { cancel, getCurrentState, handleSessionGone, start } from './matchmaking.service.js'
import { MatchmakingValidationError } from './matchmaking.validation.js'

function reply(ack, response) {
  if (typeof ack === 'function') ack(response)
}

/** All handlers use socket.data.session — attached by the Phase 3 auth
 * middleware before 'connection' fires — never a session id supplied in
 * the event payload itself. */
export function registerMatchmakingHandlers(io) {
  io.on('connection', (socket) => {
    const { sessionId, country } = socket.data.session

    socket.on(SOCKET_EVENTS.CLIENT.MATCHMAKING_START, async (payload, ack) => {
      try {
        const result = await start(sessionId, payload, country)
        reply(ack, { ok: true, ...result })
      } catch (err) {
        if (err instanceof MatchmakingValidationError) {
          reply(ack, { ok: false, error: 'INVALID_PAYLOAD' })
          return
        }
        console.error(`[matchmaking] start failed: ${err.message}`)
        reply(ack, { ok: false, error: 'SERVER_ERROR' })
        socket.emit(SOCKET_EVENTS.SERVER.MATCHMAKING_ERROR, { error: 'SERVER_ERROR' })
      }
    })

    socket.on(SOCKET_EVENTS.CLIENT.MATCHMAKING_CANCEL, async (_payload, ack) => {
      try {
        const result = await cancel(sessionId)
        reply(ack, { ok: true, ...result })
      } catch (err) {
        console.error(`[matchmaking] cancel failed: ${err.message}`)
        reply(ack, { ok: false, error: 'SERVER_ERROR' })
      }
    })

    // Read-only recovery query — e.g. right after a reconnect following a
    // page refresh — so the client can restore the Searching/Chat screen
    // instead of assuming it's idle. Never takes a payload; sessionId is
    // always the authenticated socket's own, never client-supplied.
    socket.on(SOCKET_EVENTS.CLIENT.MATCHMAKING_STATE, async (_payload, ack) => {
      try {
        const result = await getCurrentState(sessionId)
        reply(ack, { ok: true, ...result })
      } catch (err) {
        console.error(`[matchmaking] state failed: ${err.message}`)
        reply(ack, { ok: false, error: 'SERVER_ERROR' })
      }
    })

    socket.on('disconnect', async () => {
      try {
        // Multiple tabs for the same anonymous session join the same
        // session:{id} room — only treat this as a real "session gone"
        // once every socket for it has disconnected. Socket.IO removes a
        // socket from its rooms before 'disconnect' fires, so this check
        // already excludes the disconnecting socket itself.
        const remaining = await io.in(`session:${sessionId}`).fetchSockets()
        if (remaining.length === 0) {
          await handleSessionGone(sessionId)
        }
      } catch (err) {
        console.error(`[matchmaking] disconnect cleanup failed: ${err.message}`)
      }
    })
  })
}
