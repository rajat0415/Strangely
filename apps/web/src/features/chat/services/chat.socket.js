import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { socket } from '../../../lib/socket.js'

/**
 * Real chat adapter (Phase 5) — replaces chat.mock.js. Reuses the single
 * authenticated socket already in use for Phase 3 sessions and Phase 4
 * matchmaking; never opens a second connection and never sends a room id —
 * the server resolves the sender's current room/partner itself.
 */

export function sendChatMessage({ text, clientMessageId }) {
  return new Promise((resolve, reject) => {
    socket.emit(SOCKET_EVENTS.CLIENT.CHAT_SEND, { text, clientMessageId }, (response) => {
      if (response?.ok) resolve(response)
      else reject(new Error(response?.error || 'UNKNOWN_ERROR'))
    })
  })
}

/** Recovery fetch for the active room's prior messages (e.g. right after a
 * refresh) — takes no payload; the server resolves room membership from the
 * authenticated session, never a client-supplied room id. */
export function getChatHistory() {
  return new Promise((resolve, reject) => {
    socket.emit(SOCKET_EVENTS.CLIENT.CHAT_HISTORY, {}, (response) => {
      if (response?.ok) resolve(response.messages)
      else reject(new Error(response?.error || 'UNKNOWN_ERROR'))
    })
  })
}

export function sendTyping() {
  socket.emit(SOCKET_EVENTS.CLIENT.CHAT_TYPING)
}

export function sendTypingStop() {
  socket.emit(SOCKET_EVENTS.CLIENT.CHAT_TYPING_STOP)
}

export function onChatMessage(handler) {
  socket.on(SOCKET_EVENTS.SERVER.CHAT_MESSAGE, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.CHAT_MESSAGE, handler)
}

export function onPartnerTyping(handler) {
  socket.on(SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING, handler)
}

export function onPartnerTypingStop(handler) {
  socket.on(SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING_STOP, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING_STOP, handler)
}

export function onChatError(handler) {
  socket.on(SOCKET_EVENTS.SERVER.CHAT_ERROR, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.CHAT_ERROR, handler)
}
