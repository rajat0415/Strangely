import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { sendMessage, setTyping } from './chat.service.js'
import { ChatError } from './chat.validation.js'

function reply(ack, response) {
  if (typeof ack === 'function') ack(response)
}

/**
 * All handlers use socket.data.session — never a session, room, or partner
 * id supplied in the event payload. Clients never join a Socket.IO room
 * for chat; messages are routed via each session's own `session:{id}` room
 * (already joined at auth time in Phase 3) after the server looks up the
 * current partner from Redis. There is no room id for a client to forge or
 * replay against, by construction.
 */
export function registerChatHandlers(io) {
  io.on('connection', (socket) => {
    const { sessionId } = socket.data.session

    socket.on(SOCKET_EVENTS.CLIENT.CHAT_SEND, async (payload, ack) => {
      try {
        const result = await sendMessage(sessionId, payload)
        reply(ack, { ok: true, timestamp: result.timestamp, duplicate: result.duplicate })
      } catch (err) {
        const code = err instanceof ChatError ? err.code : 'SERVER_ERROR'
        if (!(err instanceof ChatError)) {
          console.error(`[chat] send failed: ${err.message}`)
        }
        reply(ack, { ok: false, error: code })
        socket.emit(SOCKET_EVENTS.SERVER.CHAT_ERROR, { error: code })
      }
    })

    socket.on(SOCKET_EVENTS.CLIENT.CHAT_TYPING, async () => {
      try {
        await setTyping(sessionId, true)
      } catch (err) {
        console.error(`[chat] typing failed: ${err.message}`)
      }
    })

    socket.on(SOCKET_EVENTS.CLIENT.CHAT_TYPING_STOP, async () => {
      try {
        await setTyping(sessionId, false)
      } catch (err) {
        console.error(`[chat] typing-stop failed: ${err.message}`)
      }
    })
  })
}
