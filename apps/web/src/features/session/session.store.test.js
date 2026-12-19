import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./session.service.js', () => ({
  initSession: vi.fn(),
}))

const { initSession } = await import('./session.service.js')
const { useSessionStore } = await import('./session.store.js')

describe('session.store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSessionStore.setState({ status: 'idle', session: null, error: null })
  })

  it('transitions idle -> loading -> ready on a successful init', async () => {
    const session = { status: 'created', sessionRef: 'abc', createdAt: 1, expiresAt: 2 }
    initSession.mockResolvedValue(session)

    const promise = useSessionStore.getState().init()
    expect(useSessionStore.getState().status).toBe('loading')

    await promise

    expect(useSessionStore.getState().status).toBe('ready')
    expect(useSessionStore.getState().session).toEqual(session)
  })

  it('transitions to error when session init fails', async () => {
    initSession.mockRejectedValue(new Error('Session init failed (500)'))

    await useSessionStore.getState().init()

    expect(useSessionStore.getState().status).toBe('error')
    expect(useSessionStore.getState().error).toMatch(/500/)
  })

  it('never calls initSession more than once for concurrent init() calls', async () => {
    let resolveFn
    initSession.mockReturnValue(
      new Promise((resolve) => {
        resolveFn = resolve
      })
    )

    const first = useSessionStore.getState().init()
    const second = useSessionStore.getState().init()
    const third = useSessionStore.getState().init()

    resolveFn({ status: 'created', sessionRef: 'abc', createdAt: 1, expiresAt: 2 })
    await Promise.all([first, second, third])

    expect(initSession).toHaveBeenCalledTimes(1)
    expect(useSessionStore.getState().status).toBe('ready')
  })

  it('retry() re-attempts after a failure', async () => {
    initSession.mockRejectedValueOnce(new Error('Session init failed (500)'))
    await useSessionStore.getState().init()
    expect(useSessionStore.getState().status).toBe('error')

    initSession.mockResolvedValueOnce({ status: 'created', sessionRef: 'abc', createdAt: 1, expiresAt: 2 })
    await useSessionStore.getState().retry()

    expect(useSessionStore.getState().status).toBe('ready')
    expect(initSession).toHaveBeenCalledTimes(2)
  })
})
