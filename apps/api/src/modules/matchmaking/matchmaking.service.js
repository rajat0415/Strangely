import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { getIO } from '../../sockets/ioRegistry.js'
import { getSessionCountry } from '../session/session.service.js'
import { attemptMatch } from './matchmaking.engine.js'
import { getRoom, getState, releaseSession } from './matchmaking.repository.js'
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
    const room = await getRoom(result.roomId)
    const createdAt = room?.createdAt ?? Date.now()

    io.to(sessionRoom(sessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, {
      roomId: result.roomId,
      createdAt,
      partner: { country: result.partnerCountry },
    })
    io.to(sessionRoom(result.partnerSessionId)).emit(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, {
      roomId: result.roomId,
      createdAt,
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

/**
 * Read-only recovery query for a reconnecting client (e.g. after a page
 * refresh) to find out what it was doing without creating, enqueuing, or
 * mutating anything — a plain Redis read of this session's own `mm:state`.
 * `sessionId` always comes from the authenticated socket, never a payload,
 * so a client can't query (or infer) another session's state.
 */
export async function getCurrentState(sessionId) {
  const state = await getState(sessionId)
  if (!state) return { status: 'idle' }

  if (state.status === 'searching') return { status: 'searching' }

  if (state.status === 'matched') {
    const [country, room] = await Promise.all([
      getSessionCountry(state.partnerSessionId),
      getRoom(state.roomId),
    ])
    return { status: 'matched', roomId: state.roomId, createdAt: room?.createdAt, partner: { country } }
  }

  return { status: 'idle' }
}
