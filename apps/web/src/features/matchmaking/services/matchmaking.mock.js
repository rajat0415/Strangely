/**
 * MOCK matchmaking adapter — Phase 2 only.
 *
 * This simulates the shape of a future Socket.IO-driven matchmaking flow
 * (`matchmaking:start` -> `matchmaking:matched` / `matchmaking:cancelled`)
 * without touching the network. Replace this module's internals in Phase 4
 * with real socket calls; keep the same exported function signatures so
 * `matchmaking.store.js` and the UI do not need to change.
 */

const MOCK_STRANGERS = [
  { country: 'Japan', flag: '🇯🇵' },
  { country: 'Brazil', flag: '🇧🇷' },
  { country: 'Germany', flag: '🇩🇪' },
  { country: 'Canada', flag: '🇨🇦' },
  { country: 'France', flag: '🇫🇷' },
  { country: 'South Korea', flag: '🇰🇷' },
  { country: 'United Kingdom', flag: '🇬🇧' },
]

const MATCH_DELAY_MS = 2600

/**
 * Starts a simulated search. Resolves with a mock stranger once "matched",
 * unless cancelled first via the returned `cancel()` function.
 *
 * @param {{gender: string, locationScope: string, country?: string}} preferences
 * @returns {{ promise: Promise<{id: string, country: string, flag: string}>, cancel: () => void }}
 */
export function simulateMatchmaking(preferences) {
  let timeoutId
  let cancelled = false
  let rejectRef

  const promise = new Promise((resolve, reject) => {
    rejectRef = reject
    timeoutId = setTimeout(() => {
      if (cancelled) return
      const pool =
        preferences.locationScope === 'same_country'
          ? MOCK_STRANGERS.filter((s) => s.country === preferences.countryName) ||
            MOCK_STRANGERS
          : MOCK_STRANGERS
      const stranger = (pool.length ? pool : MOCK_STRANGERS)[
        Math.floor(Math.random() * (pool.length || MOCK_STRANGERS.length))
      ]
      resolve({
        id: `mock-${Date.now()}`,
        country: stranger.country,
        flag: stranger.flag,
      })
    }, MATCH_DELAY_MS)
  })

  function cancel() {
    cancelled = true
    clearTimeout(timeoutId)
    rejectRef(new Error('cancelled'))
  }

  return { promise, cancel }
}
