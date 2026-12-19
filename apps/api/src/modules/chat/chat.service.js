import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { getIO } from '../../sockets/ioRegistry.js'
import { checkRateLimit, getActiveRoomForSession, markMessageSeen } from './chat.repository.js'
import { ChatError, validateChatMessage } from './chat.validation.js'

function sessionRoom(sessionId) {
  return `session:${sessionId}`
}

/**
 * Validates, authorizes, rate-limits, and delivers a chat message. Sender
 * identity, recipient identity, room membership, and the timestamp are all
 * resolved here, server-side — none of them are ever taken from the
 * client payload. Returns the server-accepted timestamp for the sender's
 * ack; the recipient gets the message via its own emit below, which is a
 * genuinely separate delivery, not merely "we accepted it."
 */
export async function sendMessage(sessionId, rawPayload) {
  const { text, clientMessageId } = validateChatMessage(rawPayload)

  const room = await getActiveRoomForSession(sessionId)
  if (!room) {
    throw new ChatError('NO_ACTIVE_ROOM')
  }

  const withinLimit = await checkRateLimit(sessionId)
  if (!withinLimit) {
    throw new ChatError('RATE_LIMITED')
  }

  const firstDelivery = await markMessageSeen(sessionId, clientMessageId)
  const timestamp = Date.now()

  if (firstDelivery) {
    getIO().to(sessionRoom(room.partnerSessionId)).emit(SOCKET_EVENTS.SERVER.CHAT_MESSAGE, {
      id: clientMessageId,
      text,
      timestamp,
    })
  }
  // A duplicate clientMessageId (client retry) is accepted again (so the
  // retry's own ack resolves normally) but is NOT re-delivered to the
  // partner — it was already delivered the first time.

  return { timestamp, duplicate: !firstDelivery }
}

/** Typing indicators are a courtesy, not authorization-sensitive — but they
 * still only ever reach the current room's partner, resolved the same
 * server-side way as sendMessage, never a client-chosen target. Silently
 * ignored if the session has no active room (e.g. a stray event after the
 * room already ended). */
export async function setTyping(sessionId, isTyping) {
  const room = await getActiveRoomForSession(sessionId)
  if (!room) return

  const event = isTyping
    ? SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING
    : SOCKET_EVENTS.SERVER.CHAT_PARTNER_TYPING_STOP
  getIO().to(sessionRoom(room.partnerSessionId)).emit(event)
}
