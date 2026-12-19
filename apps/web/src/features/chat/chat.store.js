import { create } from 'zustand'

import {
  getChatHistory,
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
  status: 'idle', // 'idle' | 'loading' | 'connected' | 'ended'
  messages: [],
  partnerTyping: false,

  /**
   * Called once matchmaking confirms a match — whether a brand-new match
   * (room has no history yet) or a recovered one after a refresh (room may
   * already have messages). Always fetches history rather than branching on
   * which case this is, so both paths share one code path: a fresh room's
   * history is simply empty. Goes through 'loading' first so the UI never
   * shows an empty conversation before restored messages arrive.
   *
   * `partnerCountryName` seeds a one-time "Connected with a stranger from
   * X. Say hello." system notice — but only when history comes back empty,
   * i.e. a genuinely fresh match. A recovered conversation already has
   * messages, so it isn't shown again after a refresh.
   */
  async start(partnerCountryName) {
    set({ status: 'loading', messages: [], partnerTyping: false })
    let messages = []
    try {
      messages = await getChatHistory()
    } catch {
      // History couldn't be fetched (e.g. the room already ended) — still
      // let the conversation proceed with whatever arrives from here.
    }
    // If reset()/end() ran while this fetch was in flight (e.g. Next/End
    // Chat clicked immediately), don't resurrect a stale conversation.
    if (get().status !== 'loading') return

    if (messages.length === 0) {
      const text = partnerCountryName
        ? `Connected with a stranger from ${partnerCountryName}. Say hello.`
        : 'Connected with a stranger. Say hello.'
      messages = [{ id: 'system-connected', kind: 'system', text }]
    }
    set({ status: 'connected', messages })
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
