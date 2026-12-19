import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Globe, MapPin, Users } from 'lucide-react'

import { Header } from '../../components/layout/Header.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { LoadingIndicator } from '../../components/ui/LoadingIndicator.jsx'
import { OnlineBadge } from '../../components/feedback/OnlineBadge.jsx'
import { usePreferencesStore, COUNTRIES } from '../preferences/preferences.store.js'
import { useMatchmakingStore } from './matchmaking.store.js'

const GENDER_LABEL = { everyone: 'Everyone', men: 'Men', women: 'Women' }

function formatElapsed(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0')
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function SearchingPage() {
  const navigate = useNavigate()
  const selfGender = usePreferencesStore((s) => s.selfGender)
  const gender = usePreferencesStore((s) => s.gender)
  const locationScope = usePreferencesStore((s) => s.locationScope)
  const country = usePreferencesStore((s) => s.country)

  const status = useMatchmakingStore((s) => s.status)
  const errorMessage = useMatchmakingStore((s) => s.errorMessage)
  const start = useMatchmakingStore((s) => s.start)
  const cancel = useMatchmakingStore((s) => s.cancel)

  const [elapsed, setElapsed] = useState(0)
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    // A refresh recovers matchmaking state (see SessionGate.jsx) before this
    // page ever mounts — if that recovery already found an active search or
    // match, don't call start() again: it would be a harmless no-op for
    // "searching" (the server already short-circuits a duplicate enqueue)
    // but would needlessly re-broadcast a matched event for "matched".
    if (status === 'searching' || status === 'matched') return

    start({ gender: selfGender, wants: gender, locationScope, country })
  }, [selfGender, gender, locationScope, country, start, status])

  useEffect(() => {
    if (status === 'matched') navigate('/chat')
  }, [status, navigate])

  useEffect(() => {
    if (status !== 'searching') return undefined
    const intervalId = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(intervalId)
  }, [status])

  function handleCancel() {
    cancel()
    navigate('/')
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex flex-col">
        <Header right={<OnlineBadge />} />
        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
          <article className="w-full max-w-md bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-8 sm:p-10 flex flex-col items-center text-center gap-6">
            <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
              Something went wrong
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {errorMessage === 'INVALID_PAYLOAD'
                ? 'Your preferences could not be understood. Please go back and try again.'
                : "We couldn't start your search. Please try again."}
            </p>
            <Button variant="secondary" onClick={() => navigate('/')}>
              Back to start
            </Button>
          </article>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header right={<OnlineBadge />} />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <article className="w-full max-w-md bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-8 sm:p-10 flex flex-col items-center text-center gap-8">
          <LoadingIndicator />

          <div className="flex flex-col items-center gap-2">
            <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
              Finding someone interesting...
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Matching you with an available stranger now.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Active search filters">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-low border border-light-surface-container-highest text-light-on-surface-variant">
              {locationScope === 'worldwide' ? <Globe size={15} aria-hidden="true" /> : <MapPin size={15} aria-hidden="true" />}
              <span className="font-label text-label-md">
                {locationScope === 'worldwide'
                  ? 'Worldwide'
                  : COUNTRIES.find((c) => c.code === country)?.name}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-low border border-light-surface-container-highest text-light-on-surface-variant">
              <Users size={15} aria-hidden="true" />
              <span className="font-label text-label-md">{GENDER_LABEL[gender]}</span>
            </span>
          </div>

          <div className="w-full pt-2 border-t border-light-surface-container-high flex flex-col items-center gap-3">
            <Button variant="secondary" className="w-full sm:w-auto" onClick={handleCancel}>
              Cancel
            </Button>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Elapsed {formatElapsed(elapsed)}
            </span>
          </div>
        </article>
      </main>
    </div>
  )
}
