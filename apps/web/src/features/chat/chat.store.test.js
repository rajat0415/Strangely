import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useChatStore } from './chat.store.js'

const MOCK_STRANGER = { id: 'mock-1', country: 'Japan', flag: '🇯🇵' }

describe('chat.store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useChatStore.setState({ status: 'idle', stranger: null, messages: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('startConversation seeds a system message and sets status connected', () => {
    useChatStore.getState().startConversation(MOCK_STRANGER)

    const state = useChatStore.getState()
    expect(state.status).toBe('connected')
    expect(state.stranger).toEqual(MOCK_STRANGER)
    expect(state.messages).toHaveLength(1)
    expect(state.messages[0].kind).toBe('system')
  })

  it('sendMessage appends an outgoing message and later a simulated reply', async () => {
    useChatStore.getState().startConversation(MOCK_STRANGER)
    useChatStore.getState().sendMessage('hello there')

    let state = useChatStore.getState()
    expect(state.messages).toHaveLength(2)
    expect(state.messages[1]).toMatchObject({ kind: 'outgoing', text: 'hello there' })

    await vi.advanceTimersByTimeAsync(3500)

    state = useChatStore.getState()
    expect(state.messages).toHaveLength(3)
    expect(state.messages[2].kind).toBe('incoming')
  })

  it('ignores blank messages', () => {
    useChatStore.getState().startConversation(MOCK_STRANGER)
    useChatStore.getState().sendMessage('   ')

    expect(useChatStore.getState().messages).toHaveLength(1)
  })

  it('endConversation clears messages and stranger', () => {
    useChatStore.getState().startConversation(MOCK_STRANGER)
    useChatStore.getState().sendMessage('hi')
    useChatStore.getState().endConversation()

    const state = useChatStore.getState()
    expect(state.status).toBe('ended')
    expect(state.messages).toHaveLength(0)
    expect(state.stranger).toBeNull()
  })

  it('does not accept new messages after the conversation has ended', () => {
    useChatStore.getState().startConversation(MOCK_STRANGER)
    useChatStore.getState().endConversation()
    useChatStore.getState().sendMessage('are you there?')

    expect(useChatStore.getState().messages).toHaveLength(0)
  })
})
