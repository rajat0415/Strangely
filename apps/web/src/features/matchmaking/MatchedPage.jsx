import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flag, Globe, Shuffle, UserX } from 'lucide-react'

import { Header } from '../../components/layout/Header.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { useMatchmakingStore } from './matchmaking.store.js'

/**
 * Phase 4's "connected" screen for a real match. Deliberately separate from
 * the Phase 2 mock ChatPage/chat.store — real-time messaging arrives in
 * Phase 5, so this screen only confirms the match and exposes the
 * real Next/End/Block actions already wired to the backend.
 */
export function MatchedPage() {
  const navigate = useNavigate()
  const status = useMatchmakingStore((s) => s.status)
  const partner = useMatchmakingStore((s) => s.partner)
  const cancel = useMatchmakingStore((s) => s.cancel)
  const blockPartner = useMatchmakingStore((s) => s.blockPartner)

  useEffect(() => {
    if (status === 'cancelled') navigate('/disconnected')
  }, [status, navigate])

  async function handleNext() {
    await cancel()
    navigate('/searching')
  }

  async function handleEndChat() {
    await cancel()
    navigate('/')
  }

  async function handleBlock() {
    await blockPartner()
    navigate('/disconnected')
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <article className="w-full max-w-md bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-8 sm:p-10 flex flex-col items-center text-center gap-6">
          <div className="w-14 h-14 rounded-full bg-light-primary-container flex items-center justify-center">
            <Globe size={24} className="text-light-on-primary-container" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
              You&apos;re connected
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {partner?.country
                ? `Your stranger is connecting from ${partner.country}.`
                : "You're connected with a stranger."}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Real-time messaging arrives in Phase 5 — for now you can move on, end, or block.
            </p>
          </div>

          <div className="w-full pt-2 border-t border-light-surface-container-high flex flex-col items-center gap-2.5">
            <Button className="w-full sm:w-auto" onClick={handleNext}>
              <Shuffle size={16} aria-hidden="true" />
              Next stranger
            </Button>
            <Button variant="secondary" className="w-full sm:w-auto" onClick={handleEndChat}>
              End chat
            </Button>
            <Button variant="ghost" className="w-full sm:w-auto" onClick={handleBlock}>
              <UserX size={16} aria-hidden="true" />
              Block stranger
            </Button>
            <Button variant="ghost" className="w-full sm:w-auto" disabled>
              <Flag size={16} aria-hidden="true" />
              Report (coming soon)
            </Button>
          </div>
        </article>
      </main>
    </div>
  )
}
