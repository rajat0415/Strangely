import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = {}

vi.mock('./services/chat.socket.js', () => ({
  sendChatMessage: vi.fn(),
  getChatHistory: vi.fn(),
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

const { sendChatMessage, getChatHistory, sendTyping, sendTypingStop } = await import('./services/chat.socket.js')
const { useChatStore } = await import('./chat.store.js')

describe('chat.store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getChatHistory.mockResolvedValue([])
    useChatStore.setState({ status: 'idle', messages: [], partnerTyping: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('start() resets to a clean conversation (plus a connected-notice) when the room has no history', async () => {
    useChatStore.setState({ messages: [{ id: 'old', kind: 'incoming', text: 'leftover' }] })
    await useChatStore.getState().start()

    const state = useChatStore.getState()
    expect(state.status).toBe('connected')
    expect(state.messages).toHaveLength(1)
    expect(state.messages[0]).toMatchObject({ kind: 'system' })
  })

  it("start() seeds a 'connected' system notice naming the partner's country, for a fresh (history-less) match", async () => {
    await useChatStore.getState().start('Japan')

    const state = useChatStore.getState()
    expect(state.messages).toEqual([
      { id: 'system-connected', kind: 'system', text: 'Connected with a stranger from Japan. Say hello.' },
    ])
  })

  it('does not re-seed the connected notice when recovered history already exists', async () => {
    getChatHistory.mockResolvedValue([{ id: 'm1', text: 'hi', timestamp: 1, kind: 'incoming' }])

    await useChatStore.getState().start('Japan')

    const state = useChatStore.getState()
    expect(state.messages).toEqual([{ id: 'm1', text: 'hi', timestamp: 1, kind: 'incoming' }])
  })

  it('start() goes through a loading state while history is being fetched', () => {
    let resolveHistory
    getChatHistory.mockReturnValue(new Promise((resolve) => { resolveHistory = resolve }))

    const promise = useChatStore.getState().start()

    expect(useChatStore.getState().status).toBe('loading')

    resolveHistory([])
    return promise
  })

  it('start() restores recovered history in order', async () => {
    const history = [
      { id: 'm1', text: 'hi', timestamp: 1, kind: 'incoming' },
      { id: 'm2', text: 'hey', timestamp: 2, kind: 'outgoing' },
    ]
    getChatHistory.mockResolvedValue(history)

    await useChatStore.getState().start()

    const state = useChatStore.getState()
    expect(state.status).toBe('connected')
    expect(state.messages).toEqual(history)
  })

  it('start() still reaches connected (with just the notice) if history fetch fails', async () => {
    getChatHistory.mockRejectedValue(new Error('SERVER_ERROR'))

    await useChatStore.getState().start()

    const state = useChatStore.getState()
    expect(state.status).toBe('connected')
    expect(state.messages).toHaveLength(1)
    expect(state.messages[0].kind).toBe('system')
  })

  it('reset() during an in-flight start() prevents the fetched history from overwriting it', async () => {
    let resolveHistory
    getChatHistory.mockReturnValue(new Promise((resolve) => { resolveHistory = resolve }))

    const promise = useChatStore.getState().start()
    useChatStore.getState().reset()
    resolveHistory([{ id: 'late', text: 'late message', timestamp: 1, kind: 'incoming' }])
    await promise

    const state = useChatStore.getState()
    expect(state.status).toBe('idle')
    expect(state.messages).toEqual([])
  })

  // These tests are about sendMessage/end/typing/push-event behavior, not the
  // connected-notice itself — seeding one pre-existing history message (as a
  // recovered room would have) keeps that notice out of the way so message
  // indices below stay simple.
  const seedHistory = [{ id: 'seed', kind: 'incoming', text: 'seed', timestamp: 0 }]

  it('sendMessage appends an optimistic outgoing message, then confirms it on ack', async () => {
    getChatHistory.mockResolvedValue(seedHistory)
    await useChatStore.getState().start()
    sendChatMessage.mockResolvedValue({ ok: true, timestamp: 12345, duplicate: false })

    const promise = useChatStore.getState().sendMessage('hello there')

    let state = useChatStore.getState()
    expect(state.messages).toHaveLength(2)
    expect(state.messages[1]).toMatchObject({ kind: 'outgoing', text: 'hello there', pending: true })

    await promise

    state = useChatStore.getState()
    expect(state.messages[1].pending).toBe(false)
    expect(state.messages[1].timestamp).toBe(12345)
    expect(sendChatMessage).toHaveBeenCalledWith({ text: 'hello there', clientMessageId: expect.any(String) })
  })

  it('marks a message failed if the server rejects it', async () => {
    getChatHistory.mockResolvedValue(seedHistory)
    await useChatStore.getState().start()
    sendChatMessage.mockRejectedValue(new Error('NO_ACTIVE_ROOM'))

    await useChatStore.getState().sendMessage('hello')

    const state = useChatStore.getState()
    expect(state.messages[1].failed).toBe(true)
    expect(state.messages[1].pending).toBe(false)
  })

  it('ignores blank messages', async () => {
    getChatHistory.mockResolvedValue(seedHistory)
    await useChatStore.getState().start()
    useChatStore.getState().sendMessage('   ')

    expect(useChatStore.getState().messages).toHaveLength(1)
    expect(sendChatMessage).not.toHaveBeenCalled()
  })

  it('does not accept new messages once the conversation has ended', async () => {
    await useChatStore.getState().start()
    useChatStore.getState().end()
    useChatStore.getState().sendMessage('are you there?')

    expect(sendChatMessage).not.toHaveBeenCalled()
  })

  it('a chat:message push event appends an incoming message and clears the typing flag', async () => {
    getChatHistory.mockResolvedValue(seedHistory)
    await useChatStore.getState().start()
    useChatStore.setState({ partnerTyping: true })

    handlers.message({ id: 'srv-1', text: 'hi back', timestamp: 999 })

    const state = useChatStore.getState()
    expect(state.messages).toHaveLength(2)
    expect(state.messages[1]).toEqual({ id: 'srv-1', kind: 'incoming', text: 'hi back', timestamp: 999 })
    expect(state.partnerTyping).toBe(false)
  })

  it('does not duplicate an already-seen incoming message id', async () => {
    getChatHistory.mockResolvedValue(seedHistory)
    await useChatStore.getState().start()
    handlers.message({ id: 'srv-1', text: 'hi', timestamp: 1 })
    handlers.message({ id: 'srv-1', text: 'hi', timestamp: 1 })

    expect(useChatStore.getState().messages).toHaveLength(2)
  })

  it('partner-typing and partner-typing-stop push events toggle partnerTyping', () => {
    handlers.partnerTyping()
    expect(useChatStore.getState().partnerTyping).toBe(true)

    handlers.partnerTypingStop()
    expect(useChatStore.getState().partnerTyping).toBe(false)
  })

  it('notifyTyping/notifyTypingStop only emit while connected', async () => {
    useChatStore.getState().notifyTyping()
    expect(sendTyping).not.toHaveBeenCalled()

    await useChatStore.getState().start()
    useChatStore.getState().notifyTyping()
    expect(sendTyping).toHaveBeenCalledTimes(1)

    useChatStore.getState().notifyTypingStop()
    expect(sendTypingStop).toHaveBeenCalledTimes(1)
  })

  it('end() stops accepting messages and clears the typing flag', async () => {
    await useChatStore.getState().start()
    useChatStore.setState({ partnerTyping: true })
    useChatStore.getState().end()

    const state = useChatStore.getState()
    expect(state.status).toBe('ended')
    expect(state.partnerTyping).toBe(false)
  })

  it('reset() clears everything back to idle', async () => {
    await useChatStore.getState().start()
    useChatStore.setState({ messages: [{ id: '1', kind: 'incoming', text: 'hi' }] })
    useChatStore.getState().reset()

    const state = useChatStore.getState()
    expect(state.status).toBe('idle')
    expect(state.messages).toHaveLength(0)
  })
})
