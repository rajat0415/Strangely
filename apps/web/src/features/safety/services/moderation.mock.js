/**
 * MOCK moderation adapter — Phase 2 only.
 *
 * Simulates the future `moderation:report` event and its server
 * acknowledgement. No report is persisted anywhere; replace this module in
 * Phase 6 with real socket/API calls.
 */

export function submitReport({ reason, details }) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ success: true, reason, details: details || null, submittedAt: new Date().toISOString() })
    }, 700)
  })
}
