import { useNavigate } from 'react-router-dom'
import { Home, Shuffle, UserX } from 'lucide-react'

import { Header } from '../../components/layout/Header.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { useMatchmakingStore } from '../matchmaking/matchmaking.store.js'

export function DisconnectedPage() {
  const navigate = useNavigate()
  const resetMatchmaking = useMatchmakingStore((s) => s.reset)

  function handleFindAnother() {
    resetMatchmaking()
    navigate('/searching')
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <article className="w-full max-w-md bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-8 sm:p-10 flex flex-col items-center text-center gap-6">
          <div className="w-14 h-14 rounded-full bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center">
            <UserX size={24} className="text-light-on-surface-variant" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Stranger disconnected
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              That conversation has ended. No messages were saved.
            </p>
          </div>

          <div className="w-full pt-2 border-t border-light-surface-container-high flex flex-col items-center gap-2.5">
            <Button className="w-full sm:w-auto" onClick={handleFindAnother}>
              <Shuffle size={16} aria-hidden="true" />
              Find another stranger
            </Button>
            <Button variant="ghost" className="w-full sm:w-auto" onClick={() => navigate('/')}>
              <Home size={16} aria-hidden="true" />
              Back to home
            </Button>
          </div>
        </article>
      </main>
    </div>
  )
}
