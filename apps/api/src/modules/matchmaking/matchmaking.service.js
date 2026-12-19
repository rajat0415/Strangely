import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { getIO } from '../../sockets/ioRegistry.js'
import { attemptMatch } from './matchmaking.engine.js'
import { blockSession, getState, releaseSession } from './matchmaking.repository.js'
import { validateMatchmakingAttributes } from './matchmaking.validation.js'

function sessionRoom(sessionId) {
  return `session:${sessionId}`
}

/** Starts (or idempotently resumes) a search. `country` is the caller's
 * server-resolved country (from socket.data.session.country, set once at
 * session creation from the visitor's IP) — never anything from rawPayload,
 * which is never trusted for country. Resolves to the result for the
 * CALLING session only — the partner, if any, is notified separately via
 * the broadcast event below, which is the single source of truth both
 * sides' UIs react to. */
export async function start(sessionId, rawPayload, country) {
  const attrs = validateMatchmakingAttributes(rawPayload)
  const result = await attemptMatch({ sessionId, ...attrs, country })
  const io = getIO()

  if (result.status === 'matched') {
    io.to(sessionRoom(sessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, {
      roomId: result.roomId,
      partner: { country: result.partnerCountry },
    })
    io.to(sessionRoom(result.partnerSessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, {
      roomId: result.roomId,
      partner: { country },
    })
    return { status: 'matched', roomId: result.roomId }
  }

  io.to(sessionRoom(sessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_SEARCHING)
  return { status: 'searching' }
}

/** Ends whatever matchmaking state the session is in — a waiting search or
 * an active room — and tells the partner if there was one. Idempotent: a
 * session with no active state is a safe no-op. */
export async function cancel(sessionId) {
  const partnerId = await releaseSession(sessionId)
  const io = getIO()

  io.to(sessionRoom(sessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_CANCELLED)
  if (partnerId) {
    io.to(sessionRoom(partnerId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_PARTNER_DISCONNECTED)
  }

  return { status: 'cancelled' }
}

/** Same cleanup as cancel(), but for when the session's socket is already
 * gone (ordinary disconnect or session revocation) — there is no one left
 * to emit MATCHMAKING_CANCELLED to. */
export async function handleSessionGone(sessionId) {
  const partnerId = await releaseSession(sessionId)
  if (partnerId) {
    getIO().to(sessionRoom(partnerId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_PARTNER_DISCONNECTED)
  }
  return partnerId
}

/** Blocks the session's current room partner (if any), ending the room and
 * applying the cooldown exactly like a normal disconnect, plus recording
 * the block so the pair is excluded from future matches for as long as
 * this session's block-set entry exists. This is anonymous and session-
 * scoped: a new session (after this one ends) has no memory of the block. */
export async function blockCurrentPartner(sessionId) {
  const state = await getState(sessionId)
  if (!state || state.status !== 'matched' || !state.partnerSessionId) {
    return { status: 'no_active_room' }
  }

  const partnerId = state.partnerSessionId
  await blockSession(sessionId, partnerId)
  await releaseSession(sessionId)
  getIO().to(sessionRoom(partnerId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_PARTNER_DISCONNECTED)

  return { status: 'blocked' }
}
