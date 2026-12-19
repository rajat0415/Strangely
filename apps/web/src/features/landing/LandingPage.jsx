import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react'

import { Header } from '../../components/layout/Header.jsx'
import { Footer } from '../../components/layout/Footer.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { OnlineBadge } from '../../components/feedback/OnlineBadge.jsx'
import { GenderPreference } from '../preferences/components/GenderPreference.jsx'
import { LocationPreference } from '../preferences/components/LocationPreference.jsx'
import { SelfGenderPreference } from '../preferences/components/SelfGenderPreference.jsx'
import { usePreferencesStore } from '../preferences/preferences.store.js'
import { useMatchmakingStore } from '../matchmaking/matchmaking.store.js'

export function LandingPage() {
  const navigate = useNavigate()
  const selfGender = usePreferencesStore((s) => s.selfGender)
  const resetMatchmaking = useMatchmakingStore((s) => s.reset)

  function handleStartChatting() {
    resetMatchmaking()
    navigate('/searching')
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header right={<OnlineBadge />} />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4 sm:py-6">
        <div className="w-full max-w-xl flex flex-col items-center text-center gap-4 sm:gap-5">
          <div className="flex flex-col items-center gap-2">
            <h1 className="font-display text-display-lg-mobile sm:text-headline-lg text-light-on-surface text-balance">
              The world is one conversation away.
            </h1>
            <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-variant max-w-md text-pretty">
              Meet someone new anywhere in the world in seconds. Real-time, one-on-one text
              conversations with zero sign-up friction.
            </p>
          </div>

          <article className="w-full bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-4 sm:p-6 text-left flex flex-col gap-4">
            <SelfGenderPreference />
            <LocationPreference />
            <GenderPreference />

            <footer className="pt-1 flex flex-col items-center gap-2.5">
              <Button className="w-full" onClick={handleStartChatting} disabled={!selfGender}>
                Start chatting
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
              {!selfGender ? (
                <p className="font-label text-label-md text-light-on-surface-variant text-center">
                  Select &quot;I am&quot; above to start.
                </p>
              ) : null}

              <div className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
                <Lock size={15} aria-hidden="true" />
                <span className="font-label text-label-md">
                  No account. No profile. Just conversations.
                </span>
              </div>
            </footer>
          </article>

          <div className="flex items-start gap-2 text-left max-w-md">
            <ShieldCheck size={18} className="text-light-on-surface-variant shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              For ages 18+. We can&apos;t verify identity, so never share personal info — use the
              report button if something feels wrong. See{' '}
              <Link to="/terms" className="underline hover:text-light-on-surface">
                Terms
              </Link>{' '}
              &amp;{' '}
              <Link to="/privacy" className="underline hover:text-light-on-surface">
                Privacy
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
