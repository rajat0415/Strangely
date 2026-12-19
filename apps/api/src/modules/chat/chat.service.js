import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { getIO } from '../../sockets/ioRegistry.js'
import {
  appendMessageToHistory,
  checkRateLimit,
  getActiveRoomForSession,
  getMessageHistory,
  markMessageSeen,
} from './chat.repository.js'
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
    // Stored before the partner is notified and before this function returns
    // (and thus before the sender's own ack) — so a refresh racing a
    // just-sent message can never observe it delivered/acked but missing
    // from history.
    await appendMessageToHistory(room.roomId, {
      id: clientMessageId,
      senderSessionId: sessionId,
      text,
      timestamp,
    })
    getIO().to(sessionRoom(room.partnerSessionId)).emit(SOCKET_EVENTS.SERVER.CHAT_MESSAGE, {
      id: clientMessageId,
      text,
      timestamp,
    })
  }
  // A duplicate clientMessageId (client retry) is accepted again (so the
  // retry's own ack resolves normally) but is NOT re-delivered to the
  // partner, and NOT re-appended to history — it was already stored and
  // delivered the first time.

  return { timestamp, duplicate: !firstDelivery }
}

/**
 * Read-only history fetch for a reconnecting client. Authorization is
 * derived the same way as sendMessage — from the authenticated session's
 * own matchmaking state — so there is no room id for a client to supply or
 * forge; a session with no active room simply gets an empty history.
 */
export async function getHistory(sessionId) {
  const room = await getActiveRoomForSession(sessionId)
  if (!room) return []

  const entries = await getMessageHistory(room.roomId)
  return entries.map((entry) => ({
    id: entry.id,
    text: entry.text,
    timestamp: entry.timestamp,
    kind: entry.senderSessionId === sessionId ? 'outgoing' : 'incoming',
  }))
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
