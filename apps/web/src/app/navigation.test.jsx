import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const handlers = {}

vi.mock('../features/matchmaking/services/matchmaking.socket.js', () => ({
  startMatchmaking: vi.fn(() => new Promise(() => {})),
  cancelMatchmaking: vi.fn().mockResolvedValue({ ok: true, status: 'cancelled' }),
  blockCurrentPartner: vi.fn().mockResolvedValue({ ok: true, status: 'blocked' }),
  onMatchmakingMatched: (handler) => {
    handlers.matched = handler
    return () => delete handlers.matched
  },
  onMatchmakingCancelled: (handler) => {
    handlers.cancelled = handler
    return () => delete handlers.cancelled
  },
  onPartnerDisconnected: (handler) => {
    handlers.partnerDisconnected = handler
    return () => delete handlers.partnerDisconnected
  },
  onMatchmakingError: (handler) => {
    handlers.error = handler
    return () => delete handlers.error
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

describe('landing -> searching -> matched navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    })
    useMatchmakingStore.setState({ status: 'idle', roomId: null, partner: null, errorMessage: null })
    useChatStore.setState({ status: 'idle', stranger: null, messages: [] })
    usePreferencesStore.setState({ selfGender: null, gender: 'everyone', locationScope: 'worldwide' })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('goes from landing to the searching screen on Start chatting once a gender is selected', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/')

    expect(screen.getByRole('button', { name: /start chatting/i })).toBeDisabled()

    await user.click(screen.getByRole('radio', { name: 'Man' }))
    await user.click(screen.getByRole('button', { name: /start chatting/i }))

    expect(screen.getByText(/finding someone interesting/i)).toBeInTheDocument()
  })

  it('automatically moves from searching to the matched screen on a matchmaking:matched event', async () => {
    renderApp('/searching')

    expect(screen.getByText(/finding someone interesting/i)).toBeInTheDocument()

    act(() => {
      handlers.matched({ roomId: 'room-1', partner: { country: 'Japan' } })
    })

    await waitFor(() => {
      expect(screen.getByText(/you.re connected/i)).toBeInTheDocument()
    })
    expect(screen.getByText(/Japan/)).toBeInTheDocument()
  })

  it('a partner-disconnected event from the matched screen moves to the disconnected screen', async () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'Japan' } })
    renderApp('/matched')

    act(() => {
      handlers.partnerDisconnected()
    })

    await waitFor(() => {
      expect(screen.getByText(/stranger disconnected/i)).toBeInTheDocument()
    })
  })
})

describe('mock chat flow (Phase 2, unaffected by real matchmaking)', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    })
    useChatStore.setState({ status: 'idle', stranger: null, messages: [] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sending a message shows it in the thread and a reply arrives later', async () => {
    useChatStore.getState().startConversation({ id: 'mock-1', country: 'Japan', flag: '🇯🇵' })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/chat')

    const input = screen.getByPlaceholderText(/write a message/i)
    await user.type(input, 'hello!')
    await user.click(screen.getByRole('button', { name: /send message/i }))

    expect(screen.getByText('hello!')).toBeInTheDocument()

    await vi.advanceTimersByTimeAsync(3500)
    expect(useChatStore.getState().messages.some((m) => m.kind === 'incoming')).toBe(true)
  })

  it('End chat navigates to the disconnected screen', async () => {
    useChatStore.getState().startConversation({ id: 'mock-1', country: 'Japan', flag: '🇯🇵' })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/chat')

    await user.click(screen.getByRole('button', { name: /end chat/i }))

    expect(screen.getByText(/stranger disconnected/i)).toBeInTheDocument()
  })
})
