import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const mmHandlers = {}
const chatHandlers = {}

vi.mock('../features/matchmaking/services/matchmaking.socket.js', () => ({
  startMatchmaking: vi.fn(() => new Promise(() => {})),
  cancelMatchmaking: vi.fn().mockResolvedValue({ ok: true, status: 'cancelled' }),
  getMatchmakingState: vi.fn(() => new Promise(() => {})),
  onMatchmakingMatched: (handler) => {
    mmHandlers.matched = handler
    return () => delete mmHandlers.matched
  },
  onMatchmakingCancelled: (handler) => {
    mmHandlers.cancelled = handler
    return () => delete mmHandlers.cancelled
  },
  onPartnerDisconnected: (handler) => {
    mmHandlers.partnerDisconnected = handler
    return () => delete mmHandlers.partnerDisconnected
  },
  onMatchmakingError: (handler) => {
    mmHandlers.error = handler
    return () => delete mmHandlers.error
  },
}))

vi.mock('../features/chat/services/chat.socket.js', () => ({
  sendChatMessage: vi.fn().mockResolvedValue({ ok: true, timestamp: 1700000000000, duplicate: false }),
  getChatHistory: vi.fn().mockResolvedValue([]),
  sendTyping: vi.fn(),
  sendTypingStop: vi.fn(),
  onChatMessage: (handler) => {
    chatHandlers.message = handler
    return () => delete chatHandlers.message
  },
  onPartnerTyping: (handler) => {
    chatHandlers.partnerTyping = handler
    return () => delete chatHandlers.partnerTyping
  },
  onPartnerTypingStop: (handler) => {
    chatHandlers.partnerTypingStop = handler
    return () => delete chatHandlers.partnerTypingStop
  },
  onChatError: (handler) => {
    chatHandlers.error = handler
    return () => delete chatHandlers.error
  },
}))

const { LandingPage } = await import('../features/landing/LandingPage.jsx')
const { SearchingPage } = await import('../features/matchmaking/SearchingPage.jsx')
const { MatchedPage } = await import('../features/matchmaking/MatchedPage.jsx')
const { ChatPage } = await import('../features/chat/ChatPage.jsx')
const { DisconnectedPage } = await import('../features/chat/DisconnectedPage.jsx')
const { useMatchmakingStore } = await import('../features/matchmaking/matchmaking.store.js')
const { useChatStore } = await import('../features/chat/chat.store.js')
const { usePreferencesStore } = await import('../features/preferences/preferences.store.js')
const { sendChatMessage } = await import('../features/chat/services/chat.socket.js')
const { startMatchmaking } = await import('../features/matchmaking/services/matchmaking.socket.js')

function renderApp(initialEntry = '/') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/searching" element={<SearchingPage />} />
        <Route path="/matched" element={<MatchedPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/disconnected" element={<DisconnectedPage />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('landing -> searching -> chat navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    })
    useMatchmakingStore.setState({ status: 'idle', roomId: null, partner: null, errorMessage: null })
    useChatStore.setState({ status: 'idle', messages: [], partnerTyping: false })
    usePreferencesStore.setState({ selfGender: null, gender: 'everyone', locationScope: 'worldwide' })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('goes from landing to the searching screen on Start chatting once a gender is selected', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/')

    expect(screen.getByRole('button', { name: /start chatting/i })).toBeDisabled()

    await user.click(within(screen.getByRole('radiogroup', { name: 'Your gender' })).getByRole('radio', { name: 'Men' }))
    await user.click(screen.getByRole('button', { name: /start chatting/i }))

    expect(screen.getByText(/finding someone to talk to/i)).toBeInTheDocument()
  })

  it('automatically moves from searching to the real chat screen on a matchmaking:matched event', async () => {
    renderApp('/searching')

    expect(screen.getByText(/finding someone to talk to/i)).toBeInTheDocument()

    act(() => {
      mmHandlers.matched({ roomId: 'room-1', partner: { country: 'JP' } })
    })

    await waitFor(() => {
      expect(screen.getByText('Stranger')).toBeInTheDocument()
    })
    expect(screen.getByText('Japan')).toBeInTheDocument()
  })

  it('sending a message shows it optimistically, and an incoming chat:message renders too', async () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/chat')

    const input = screen.getByRole('textbox', { name: /write a message/i })
    await waitFor(() => expect(input).not.toBeDisabled())
    await user.type(input, 'hello!')
    await user.click(screen.getByRole('button', { name: /send message/i }))

    expect(screen.getByText('hello!')).toBeInTheDocument()
    expect(sendChatMessage).toHaveBeenCalledWith({ text: 'hello!', clientMessageId: expect.any(String) })

    act(() => {
      chatHandlers.message({ id: 'srv-1', text: 'hi back', timestamp: Date.now() })
    })

    expect(screen.getByText('hi back')).toBeInTheDocument()
  })

  it('End chat navigates to the disconnected screen', async () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/chat')

    await user.click(screen.getByRole('button', { name: /end chat/i }))

    await waitFor(() => {
      expect(screen.getByText(/stranger disconnected/i)).toBeInTheDocument()
    })
  })

  it('reports a stranger via the inline confirm banner', async () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/chat')

    await user.click(screen.getByRole('button', { name: /report stranger/i }))
    expect(screen.getByText(/report this conversation and disconnect/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /report & leave/i }))

    await waitFor(() => {
      expect(screen.getByText(/report submitted/i)).toBeInTheDocument()
    })
  })

  it('a matchmaking:partner-disconnected event while chatting moves to the disconnected screen', async () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })
    renderApp('/chat')

    act(() => {
      mmHandlers.partnerDisconnected()
    })

    await waitFor(() => {
      expect(screen.getByText(/stranger disconnected/i)).toBeInTheDocument()
    })
  })

  describe('refresh recovery (SearchingPage mounting with already-restored state)', () => {
    it('does not call start() again when recovery already found an active search', () => {
      useMatchmakingStore.setState({ status: 'searching', roomId: null, partner: null, errorMessage: null })
      renderApp('/searching')

      expect(screen.getByText(/finding someone to talk to/i)).toBeInTheDocument()
      expect(startMatchmaking).not.toHaveBeenCalled()
    })

    it('navigates straight to chat, without calling start(), when recovery found an already-matched room', async () => {
      useMatchmakingStore.setState({
        status: 'matched',
        roomId: 'room-1',
        partner: { country: 'JP' },
        errorMessage: null,
      })
      renderApp('/searching')

      await waitFor(() => {
        expect(screen.getByText('Stranger')).toBeInTheDocument()
      })
      expect(startMatchmaking).not.toHaveBeenCalled()
    })

    it('calls start() normally for a genuinely fresh search (no recovered state)', () => {
      renderApp('/searching')

      expect(startMatchmaking).toHaveBeenCalledTimes(1)
    })
  })
})
