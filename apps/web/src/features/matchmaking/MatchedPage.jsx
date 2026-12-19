import { Navigate } from 'react-router-dom'

import { useMatchmakingStore } from './matchmaking.store.js'

/**
 * Phase 4 introduced /matched as a placeholder "you're connected" screen,
 * before real chat existed. Phase 5 replaces that placeholder with the
 * real ChatPage, so SearchingPage now navigates straight to /chat on a
 * match. This route is kept only as a safety net for a stale bookmark or
 * deep link — it simply redirects to wherever the current matchmaking
 * status actually belongs.
 */
export function MatchedPage() {
  const status = useMatchmakingStore((s) => s.status)

  if (status === 'matched') return <Navigate to="/chat" replace />
  if (status === 'searching') return <Navigate to="/searching" replace />
  return <Navigate to="/" replace />
}
