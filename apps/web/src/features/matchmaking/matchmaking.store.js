import { create } from 'zustand'

import {
  startMatchmaking,
  cancelMatchmaking,
  getMatchmakingState,
  onMatchmakingMatched,
  onMatchmakingCancelled,
  onPartnerDisconnected,
  onMatchmakingError,
} from './services/matchmaking.socket.js'

export const useMatchmakingStore = create((set, get) => ({
  status: 'idle', // 'idle' | 'searching' | 'matched' | 'cancelled' | 'error'
  roomId: null,
  roomCreatedAt: null, // server-assigned room creation time (ms epoch); survives a refresh
  partner: null, // { country }
  errorMessage: null,

  async start(attrs) {
    if (get().status === 'searching') return // guard against duplicate starts

    set({ status: 'searching', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })

    try {
      // The server emits matchmaking:matched (handled below) before this ack
      // resolves, for both the "searching" and "matched" outcomes — this
      // call only needs to surface request-level failures.
      await startMatchmaking(attrs)
    } catch (err) {
      set({ status: 'error', errorMessage: err.message })
    }
  },

  async cancel() {
    try {
      await cancelMatchmaking()
    } catch {
      // best-effort — fall through to local reset regardless
    }
    set({ status: 'cancelled', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
  },

  reset() {
    set({ status: 'idle', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
  },

  /** Read-only recovery after a (re)connect — e.g. right after a page
   * refresh. Asks the server what this session is actually doing (never
   * trusts anything locally remembered) and syncs local state to match, so
   * a refreshed client can restore Searching/Chat instead of always
   * reverting to idle. Never enqueues or mutates anything server-side. */
  async recover() {
    try {
      const result = await getMatchmakingState()
      if (result.status === 'searching') {
        set({ status: 'searching', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
      } else if (result.status === 'matched') {
        set({
          status: 'matched',
          roomId: result.roomId,
          roomCreatedAt: result.createdAt ?? null,
          partner: result.partner ?? null,
          errorMessage: null,
        })
      } else {
        set({ status: 'idle', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
      }
    } catch {
      // best-effort — if the query fails, fall back to idle rather than
      // leaving the UI stuck on a loading state indefinitely.
      set({ status: 'idle', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
    }
  },
}))

// Registered once at module load — these are server-pushed events, not
// responses to a specific start()/cancel() call, so they must be handled
// for the lifetime of the socket rather than per-component.
onMatchmakingMatched(({ roomId, createdAt, partner }) => {
  useMatchmakingStore.setState({ status: 'matched', roomId, roomCreatedAt: createdAt ?? null, partner, errorMessage: null })
})

onMatchmakingCancelled(() => {
  useMatchmakingStore.setState({ status: 'cancelled', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
})

onPartnerDisconnected(() => {
  useMatchmakingStore.setState({ status: 'cancelled', roomId: null, roomCreatedAt: null, partner: null, errorMessage: null })
})

onMatchmakingError(({ error } = {}) => {
  useMatchmakingStore.setState({ status: 'error', errorMessage: error || 'SERVER_ERROR' })
})
