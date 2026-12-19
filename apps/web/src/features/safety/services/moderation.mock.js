/**
 * MOCK moderation adapter — Phase 2 only.
 *
 * Simulates the future `moderation:report` / `moderation:block` events and
 * their server acknowledgement. No report is persisted anywhere; replace
 * this module in Phase 6 with real socket/API calls.
 */

export function submitReport({ reason, details }) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true, reason, details: details || null, submittedAt: new Date().toISOString() })
    }, 700)
  })
}

export function submitBlock() {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ success: true }), 300)
  })
}
