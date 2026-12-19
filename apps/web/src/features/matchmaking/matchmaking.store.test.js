import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const handlers = {}

vi.mock('./services/matchmaking.socket.js', () => ({
  startMatchmaking: vi.fn(),
  cancelMatchmaking: vi.fn(),
  blockCurrentPartner: vi.fn(),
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

const {
  startMatchmaking,
  cancelMatchmaking,
  blockCurrentPartner,
} = await import('./services/matchmaking.socket.js')
const { useMatchmakingStore } = await import('./matchmaking.store.js')

describe('matchmaking.store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useMatchmakingStore.setState({ status: 'idle', roomId: null, partner: null, errorMessage: null })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('moves to searching immediately on start()', () => {
    startMatchmaking.mockReturnValue(new Promise(() => {})) // never resolves in this test
    useMatchmakingStore.getState().start({ gender: 'man', wants: 'everyone', locationScope: 'worldwide', country: 'US' })

    expect(useMatchmakingStore.getState().status).toBe('searching')
    expect(startMatchmaking).toHaveBeenCalledWith({
      gender: 'man',
      wants: 'everyone',
      locationScope: 'worldwide',
      country: 'US',
    })
  })

  it('does not start a second search while one is already in progress', () => {
    startMatchmaking.mockReturnValue(new Promise(() => {}))
    const attrs = { gender: 'man', wants: 'everyone', locationScope: 'worldwide', country: 'US' }
    useMatchmakingStore.getState().start(attrs)
    useMatchmakingStore.getState().start(attrs)

    expect(startMatchmaking).toHaveBeenCalledTimes(1)
  })

  it('applies a matchmaking:matched push event regardless of which socket triggered it', () => {
    handlers.matched({ roomId: 'room-1', partner: { country: 'JP' } })

    const state = useMatchmakingStore.getState()
    expect(state.status).toBe('matched')
    expect(state.roomId).toBe('room-1')
    expect(state.partner).toEqual({ country: 'JP' })
  })

  it('sets status to error when the start() ack fails', async () => {
    startMatchmaking.mockRejectedValue(new Error('INVALID_PAYLOAD'))
    await useMatchmakingStore.getState().start({ gender: 'man', wants: 'everyone', locationScope: 'worldwide', country: 'US' })

    expect(useMatchmakingStore.getState().status).toBe('error')
    expect(useMatchmakingStore.getState().errorMessage).toBe('INVALID_PAYLOAD')
  })

  it('a matchmaking:error push event sets status to error', () => {
    handlers.error({ error: 'SERVER_ERROR' })

    expect(useMatchmakingStore.getState().status).toBe('error')
    expect(useMatchmakingStore.getState().errorMessage).toBe('SERVER_ERROR')
  })

  it('cancel() calls the socket service and resets local state', async () => {
    cancelMatchmaking.mockResolvedValue({ ok: true, status: 'cancelled' })
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })

    await useMatchmakingStore.getState().cancel()

    expect(cancelMatchmaking).toHaveBeenCalled()
    expect(useMatchmakingStore.getState().status).toBe('cancelled')
    expect(useMatchmakingStore.getState().roomId).toBeNull()
    expect(useMatchmakingStore.getState().partner).toBeNull()
  })

  it('cancel() still resets local state even if the socket call rejects', async () => {
    cancelMatchmaking.mockRejectedValue(new Error('disconnected'))
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })

    await useMatchmakingStore.getState().cancel()

    expect(useMatchmakingStore.getState().status).toBe('cancelled')
  })

  it('a matchmaking:cancelled push event resets local state', () => {
    useMatchmakingStore.setState({ status: 'searching', roomId: null, partner: null })
    handlers.cancelled()

    expect(useMatchmakingStore.getState().status).toBe('cancelled')
  })

  it('a matchmaking:partner-disconnected push event resets local state', () => {
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })
    handlers.partnerDisconnected()

    const state = useMatchmakingStore.getState()
    expect(state.status).toBe('cancelled')
    expect(state.roomId).toBeNull()
    expect(state.partner).toBeNull()
  })

  it('blockPartner() calls the socket service and resets local state', async () => {
    blockCurrentPartner.mockResolvedValue({ ok: true, status: 'blocked' })
    useMatchmakingStore.setState({ status: 'matched', roomId: 'room-1', partner: { country: 'JP' } })

    await useMatchmakingStore.getState().blockPartner()

    expect(blockCurrentPartner).toHaveBeenCalled()
    expect(useMatchmakingStore.getState().status).toBe('cancelled')
  })

  it('reset() returns to idle', () => {
    useMatchmakingStore.setState({ status: 'cancelled', roomId: null, partner: null, errorMessage: 'x' })
    useMatchmakingStore.getState().reset()

    const state = useMatchmakingStore.getState()
    expect(state.status).toBe('idle')
    expect(state.errorMessage).toBeNull()
  })
})
