import { create } from 'zustand'

import {
  startMatchmaking,
  cancelMatchmaking,
  blockCurrentPartner,
  onMatchmakingMatched,
  onMatchmakingCancelled,
  onPartnerDisconnected,
  onMatchmakingError,
} from './services/matchmaking.socket.js'

export const useMatchmakingStore = create((set, get) => ({
  status: 'idle', // 'idle' | 'searching' | 'matched' | 'cancelled' | 'error'
  roomId: null,
  partner: null, // { country }
  errorMessage: null,

  async start(attrs) {
    if (get().status === 'searching') return // guard against duplicate starts

    set({ status: 'searching', roomId: null, partner: null, errorMessage: null })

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
    set({ status: 'cancelled', roomId: null, partner: null, errorMessage: null })
  },

  async blockPartner() {
    try {
      await blockCurrentPartner()
    } catch {
      // best-effort
    }
    set({ status: 'cancelled', roomId: null, partner: null, errorMessage: null })
  },

  reset() {
    set({ status: 'idle', roomId: null, partner: null, errorMessage: null })
  },
}))

// Registered once at module load — these are server-pushed events, not
// responses to a specific start()/cancel() call, so they must be handled
// for the lifetime of the socket rather than per-component.
onMatchmakingMatched(({ roomId, partner }) => {
  useMatchmakingStore.setState({ status: 'matched', roomId, partner, errorMessage: null })
})

onMatchmakingCancelled(() => {
  useMatchmakingStore.setState({ status: 'cancelled', roomId: null, partner: null, errorMessage: null })
})

onPartnerDisconnected(() => {
  useMatchmakingStore.setState({ status: 'cancelled', roomId: null, partner: null, errorMessage: null })
})

onMatchmakingError(({ error } = {}) => {
  useMatchmakingStore.setState({ status: 'error', errorMessage: error || 'SERVER_ERROR' })
})
