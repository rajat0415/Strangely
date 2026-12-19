import { SOCKET_EVENTS } from '@anonymous-chat/shared'

import { socket } from '../../../lib/socket.js'

/**
 * Real matchmaking adapter (Phase 4) — replaces matchmaking.mock.js in
 * production use. Reuses the single authenticated socket from Phase 3; this
 * module never opens its own connection and never has access to the
 * session cookie/secret — the server identifies the caller purely from the
 * already-authenticated socket.
 */

export function startMatchmaking(attrs) {
  return new Promise((resolve, reject) => {
    socket.emit(SOCKET_EVENTS.CLIENT.MATCHMAKING_START, attrs, (response) => {
      if (response?.ok) resolve(response)
      else reject(new Error(response?.error || 'UNKNOWN_ERROR'))
    })
  })
}

export function cancelMatchmaking() {
  return new Promise((resolve, reject) => {
    socket.emit(SOCKET_EVENTS.CLIENT.MATCHMAKING_CANCEL, {}, (response) => {
      if (response?.ok) resolve(response)
      else reject(new Error(response?.error || 'UNKNOWN_ERROR'))
    })
  })
}

export function getMatchmakingState() {
  return new Promise((resolve, reject) => {
    socket.emit(SOCKET_EVENTS.CLIENT.MATCHMAKING_STATE, {}, (response) => {
      if (response?.ok) resolve(response)
      else reject(new Error(response?.error || 'UNKNOWN_ERROR'))
    })
  })
}

export function onMatchmakingMatched(handler) {
  socket.on(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.MATCHMAKING_MATCHED, handler)
}

export function onMatchmakingCancelled(handler) {
  socket.on(SOCKET_EVENTS.SERVER.MATCHMAKING_CANCELLED, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.MATCHMAKING_CANCELLED, handler)
}

export function onPartnerDisconnected(handler) {
  socket.on(SOCKET_EVENTS.SERVER.MATCHMAKING_PARTNER_DISCONNECTED, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.MATCHMAKING_PARTNER_DISCONNECTED, handler)
}

export function onMatchmakingError(handler) {
  socket.on(SOCKET_EVENTS.SERVER.MATCHMAKING_ERROR, handler)
  return () => socket.off(SOCKET_EVENTS.SERVER.MATCHMAKING_ERROR, handler)
}
