import { create } from 'zustand'

import {
  onChatError,
  onChatMessage,
  onPartnerTyping,
  onPartnerTypingStop,
  sendChatMessage,
  sendTyping,
  sendTypingStop,
} from './services/chat.socket.js'

function generateClientMessageId() {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/**
 * Real, Socket.IO-backed conversation state (Phase 5). Messages live only
 * in memory for the active conversation — nothing here is persisted to
 * localStorage/sessionStorage/IndexedDB, and reset()/start() always wipe
 * the previous conversation's messages so nothing leaks into the next one.
 */
export const useChatStore = create((set, get) => ({
  status: 'idle', // 'idle' | 'connected' | 'ended'
  messages: [],
  partnerTyping: false,

  /** Called once matchmaking confirms a match — always starts from a clean slate. */
  start() {
    set({ status: 'connected', messages: [], partnerTyping: false })
  },

  async sendMessage(text) {
    const trimmed = text.trim()
    if (!trimmed || get().status !== 'connected') return

    const clientMessageId = generateClientMessageId()
    const optimistic = {
      id: clientMessageId,
      kind: 'outgoing',
      text: trimmed,
      timestamp: Date.now(),
      pending: true,
    }
    set((state) => ({ messages: [...state.messages, optimistic] }))
    sendTypingStop()

    try {
      const response = await sendChatMessage({ text: trimmed, clientMessageId })
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === clientMessageId ? { ...m, pending: false, timestamp: response.timestamp } : m
        ),
      }))
    } catch {
      set((state) => ({
        messages: state.messages.map((m) => (m.id === clientMessageId ? { ...m, pending: false, failed: true } : m)),
      }))
    }
  },

  notifyTyping() {
    if (get().status === 'connected') sendTyping()
  },

  notifyTypingStop() {
    if (get().status === 'connected') sendTypingStop()
  },

  /** The room has ended (self-initiated or partner left) — stop accepting input. */
  end() {
    set({ status: 'ended', partnerTyping: false })
  },

  reset() {
    set({ status: 'idle', messages: [], partnerTyping: false })
  },
}))

// Registered once at module load — these are server-pushed events for the
// lifetime of the socket, not responses to a specific call.
onChatMessage((message) => {
  useChatStore.setState((state) => {
    if (state.messages.some((m) => m.id === message.id)) return state // already have it
    return {
      messages: [...state.messages, { id: message.id, kind: 'incoming', text: message.text, timestamp: message.timestamp }],
      partnerTyping: false,
    }
  })
})

onPartnerTyping(() => useChatStore.setState({ partnerTyping: true }))
onPartnerTypingStop(() => useChatStore.setState({ partnerTyping: false }))
onChatError(() => {
  // Message-level errors are already surfaced via the chat:send ack/catch
  // in sendMessage() above; this listener exists so an unsolicited
  // chat:error (e.g. from a stray typing event) doesn't go unhandled.
})
