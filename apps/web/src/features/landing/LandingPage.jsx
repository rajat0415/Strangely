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
      <Header
        right={<OnlineBadge />}
        navLinks={[
          { label: 'How it works', href: '#how-it-works' },
          { label: 'Safety', href: '#safety' },
        ]}
      />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
        <div className="w-full max-w-xl flex flex-col items-center text-center gap-8 sm:gap-10">
          <div className="flex flex-col items-center gap-4">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface text-balance">
              The world is one conversation away.
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-md text-pretty">
              Meet someone new anywhere in the world in seconds. Real-time, one-on-one text
              conversations with zero sign-up friction.
            </p>
          </div>

          <article className="w-full bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-5 sm:p-8 text-left flex flex-col gap-6">
            <SelfGenderPreference />
            <LocationPreference />
            <GenderPreference />

            <footer className="pt-2 flex flex-col items-center gap-3.5">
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
              Strangely is intended for people 18 and older. We cannot verify self-declared age or
              identity — never share personal information, and use the report button if something
              feels wrong. See our{' '}
              <Link to="/terms" className="underline hover:text-light-on-surface">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="underline hover:text-light-on-surface">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </main>

      <section id="how-it-works" className="w-full border-t border-light-surface-container-highest bg-light-surface-container-low">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex flex-col gap-8">
          <h2 className="font-headline text-headline-md text-light-on-surface text-center">How it works</h2>
          <div className="grid sm:grid-cols-3 gap-8 text-center">
            <div className="flex flex-col gap-1.5">
              <span className="font-title text-title-lg text-light-on-surface">1. Set your preferences</span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Choose who you&apos;d like to meet and where they&apos;re from.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-title text-title-lg text-light-on-surface">2. Get matched instantly</span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                We pair you with an available stranger in seconds.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-title text-title-lg text-light-on-surface">3. Start chatting</span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Talk freely, and move on to someone new whenever you like.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="safety" className="w-full border-t border-light-surface-container-highest">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface text-center">Staying safe</h2>
          <ul className="flex flex-col gap-3 font-body text-body-md text-light-on-surface-variant list-disc pl-5">
            <li>Never share personal information — your real name, address, or contact details.</li>
            <li>You&apos;re always anonymous here; there are no accounts or permanent profiles.</li>
            <li>Use the report button any time a conversation feels wrong.</li>
            <li>Strangely is intended for people 18 and older.</li>
          </ul>
        </div>
      </section>

      <Footer />
    </div>
  )
}
