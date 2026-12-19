import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

const fakeSocket = Object.assign(new EventEmitter(), {
  connected: false,
  connect: vi.fn(function connect() {
    fakeSocket.connected = true
    fakeSocket.emit('connect')
  }),
  disconnect: vi.fn(function disconnect() {
    fakeSocket.connected = false
  }),
})

vi.mock('../lib/socket.js', () => ({ socket: fakeSocket }))

const { useSessionStore } = await import('../features/session/session.store.js')
const { useMatchmakingStore } = await import('../features/matchmaking/matchmaking.store.js')
const { SessionGate } = await import('./SessionGate.jsx')

describe('SessionGate', () => {
  beforeEach(() => {
    fakeSocket.connected = false
    fakeSocket.removeAllListeners()
    fakeSocket.connect.mockClear()
    fakeSocket.disconnect.mockClear()
    vi.spyOn(useMatchmakingStore.getState(), 'recover').mockResolvedValue(undefined)
    useSessionStore.setState({ status: 'idle', session: null, error: null })
    // init() dedupes via a module-level promise guard — force a fresh one
    // per test by resolving a no-op so it doesn't actually hit the network.
    vi.spyOn(useSessionStore.getState(), 'init').mockImplementation(() => {
      useSessionStore.setState({ status: 'ready', session: { sessionRef: 's1' }, error: null })
      return Promise.resolve()
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('connects the socket, runs recovery exactly once, then renders children', async () => {
    render(
      <SessionGate>
        <div>App content</div>
      </SessionGate>
    )

    await waitFor(() => {
      expect(screen.getByText('App content')).toBeInTheDocument()
    })

    expect(fakeSocket.connect).toHaveBeenCalledTimes(1)
    expect(useMatchmakingStore.getState().recover).toHaveBeenCalledTimes(1)
  })

  it('shows a loader until the session is ready, and again while recovery is in flight', async () => {
    let resolveRecover
    useMatchmakingStore.getState().recover.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRecover = resolve
        })
    )

    render(
      <SessionGate>
        <div>App content</div>
      </SessionGate>
    )

    await waitFor(() => {
      expect(fakeSocket.connect).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText('App content')).not.toBeInTheDocument()

    resolveRecover()

    await waitFor(() => {
      expect(screen.getByText('App content')).toBeInTheDocument()
    })
  })

  it('never registers more than one "connect" listener, even across re-renders', async () => {
    const { rerender } = render(
      <SessionGate>
        <div>App content</div>
      </SessionGate>
    )

    await waitFor(() => {
      expect(screen.getByText('App content')).toBeInTheDocument()
    })

    rerender(
      <SessionGate>
        <div>App content again</div>
      </SessionGate>
    )

    expect(fakeSocket.listenerCount('connect')).toBeLessThanOrEqual(1)
  })
})
