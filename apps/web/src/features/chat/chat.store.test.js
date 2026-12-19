import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = {}

vi.mock('./services/chat.socket.js', () => ({
  sendChatMessage: vi.fn(),
  sendTyping: vi.fn(),
  sendTypingStop: vi.fn(),
  onChatMessage: (handler) => {
    handlers.message = handler
    return () => delete handlers.message
  },
  onPartnerTyping: (handler) => {
    handlers.partnerTyping = handler
    return () => delete handlers.partnerTyping
  },
  onPartnerTypingStop: (handler) => {
    handlers.partnerTypingStop = handler
    return () => delete handlers.partnerTypingStop
  },
  onChatError: (handler) => {
    handlers.error = handler
    return () => delete handlers.error
  },
}))

const { sendChatMessage, sendTyping, sendTypingStop } = await import('./services/chat.socket.js')
const { useChatStore } = await import('./chat.store.js')

describe('chat.store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useChatStore.setState({ status: 'idle', messages: [], partnerTyping: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('start() resets to a clean connected conversation', () => {
    useChatStore.setState({ messages: [{ id: 'old', kind: 'incoming', text: 'leftover' }] })
    useChatStore.getState().start()

    const state = useChatStore.getState()
    expect(state.status).toBe('connected')
    expect(state.messages).toHaveLength(0)
  })

  it('sendMessage appends an optimistic outgoing message, then confirms it on ack', async () => {
    useChatStore.getState().start()
    sendChatMessage.mockResolvedValue({ ok: true, timestamp: 12345, duplicate: false })

    const promise = useChatStore.getState().sendMessage('hello there')

    let state = useChatStore.getState()
    expect(state.messages).toHaveLength(1)
    expect(state.messages[0]).toMatchObject({ kind: 'outgoing', text: 'hello there', pending: true })

    await promise

    state = useChatStore.getState()
    expect(state.messages[0].pending).toBe(false)
    expect(state.messages[0].timestamp).toBe(12345)
    expect(sendChatMessage).toHaveBeenCalledWith({ text: 'hello there', clientMessageId: expect.any(String) })
  })

  it('marks a message failed if the server rejects it', async () => {
    useChatStore.getState().start()
    sendChatMessage.mockRejectedValue(new Error('NO_ACTIVE_ROOM'))

    await useChatStore.getState().sendMessage('hello')

    const state = useChatStore.getState()
    expect(state.messages[0].failed).toBe(true)
    expect(state.messages[0].pending).toBe(false)
  })

  it('ignores blank messages', () => {
    useChatStore.getState().start()
    useChatStore.getState().sendMessage('   ')

    expect(useChatStore.getState().messages).toHaveLength(0)
    expect(sendChatMessage).not.toHaveBeenCalled()
  })

  it('does not accept new messages once the conversation has ended', () => {
    useChatStore.getState().start()
    useChatStore.getState().end()
    useChatStore.getState().sendMessage('are you there?')

    expect(sendChatMessage).not.toHaveBeenCalled()
  })

  it('a chat:message push event appends an incoming message and clears the typing flag', () => {
    useChatStore.getState().start()
    useChatStore.setState({ partnerTyping: true })

    handlers.message({ id: 'srv-1', text: 'hi back', timestamp: 999 })

    const state = useChatStore.getState()
    expect(state.messages).toHaveLength(1)
    expect(state.messages[0]).toEqual({ id: 'srv-1', kind: 'incoming', text: 'hi back', timestamp: 999 })
    expect(state.partnerTyping).toBe(false)
  })

  it('does not duplicate an already-seen incoming message id', () => {
    useChatStore.getState().start()
    handlers.message({ id: 'srv-1', text: 'hi', timestamp: 1 })
    handlers.message({ id: 'srv-1', text: 'hi', timestamp: 1 })

    expect(useChatStore.getState().messages).toHaveLength(1)
  })

  it('partner-typing and partner-typing-stop push events toggle partnerTyping', () => {
    handlers.partnerTyping()
    expect(useChatStore.getState().partnerTyping).toBe(true)

    handlers.partnerTypingStop()
    expect(useChatStore.getState().partnerTyping).toBe(false)
  })

  it('notifyTyping/notifyTypingStop only emit while connected', () => {
    useChatStore.getState().notifyTyping()
    expect(sendTyping).not.toHaveBeenCalled()

    useChatStore.getState().start()
    useChatStore.getState().notifyTyping()
    expect(sendTyping).toHaveBeenCalledTimes(1)

    useChatStore.getState().notifyTypingStop()
    expect(sendTypingStop).toHaveBeenCalledTimes(1)
  })

  it('end() stops accepting messages and clears the typing flag', () => {
    useChatStore.getState().start()
    useChatStore.setState({ partnerTyping: true })
    useChatStore.getState().end()

    const state = useChatStore.getState()
    expect(state.status).toBe('ended')
    expect(state.partnerTyping).toBe(false)
  })

  it('reset() clears everything back to idle', () => {
    useChatStore.getState().start()
    useChatStore.setState({ messages: [{ id: '1', kind: 'incoming', text: 'hi' }] })
    useChatStore.getState().reset()

    const state = useChatStore.getState()
    expect(state.status).toBe('idle')
    expect(state.messages).toHaveLength(0)
  })
})
