import { create } from 'zustand'

import { simulateIncomingReply } from './services/chat.mock.js'

let cancelPendingReply = null

function clearPendingReply() {
  cancelPendingReply?.()
  cancelPendingReply = null
}

export const useChatStore = create((set, get) => ({
  status: 'idle', // 'idle' | 'connected' | 'partner-disconnected' | 'ended'
  stranger: null,
  messages: [],

  startConversation(stranger) {
    clearPendingReply()
    set({
      status: 'connected',
      stranger,
      messages: [
        {
          id: `system-${Date.now()}`,
          kind: 'system',
          text: `Connected with a stranger from ${stranger.country}. Say hello.`,
        },
      ],
    })
  },

  sendMessage(text) {
    const trimmed = text.trim()
    if (!trimmed || get().status !== 'connected') return

    const message = {
      id: `me-${Date.now()}`,
      kind: 'outgoing',
      text: trimmed,
      timestamp: new Date().toISOString(),
    }
    set((state) => ({ messages: [...state.messages, message] }))

    clearPendingReply()
    cancelPendingReply = simulateIncomingReply((replyText) => {
      if (get().status !== 'connected') return
      set((state) => ({
        messages: [
          ...state.messages,
          {
            id: `stranger-${Date.now()}`,
            kind: 'incoming',
            text: replyText,
            timestamp: new Date().toISOString(),
          },
        ],
      }))
    })
  },

  /** Ends the current mock conversation, e.g. before searching for the next. */
  endConversation() {
    clearPendingReply()
    set({ status: 'ended', messages: [], stranger: null })
  },

  /** The partner "disconnecting" on their end, distinct from the user leaving. */
  partnerDisconnected() {
    clearPendingReply()
    set({ status: 'partner-disconnected' })
  },

  reset() {
    clearPendingReply()
    set({ status: 'idle', stranger: null, messages: [] })
  },
}))
