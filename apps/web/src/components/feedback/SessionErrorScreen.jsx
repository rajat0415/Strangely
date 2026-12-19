import { WifiOff } from 'lucide-react'

import { Button } from '../ui/Button.jsx'

export function SessionErrorScreen({ onRetry }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-light-surface-container-lowest border border-light-surface-container-highest rounded-lg p-8 flex flex-col items-center text-center gap-5">
        <div className="w-12 h-12 rounded-full bg-light-error-container flex items-center justify-center">
          <WifiOff size={22} className="text-light-on-error-container" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-title text-title-lg text-light-on-surface">
            Can&apos;t reach Strangely
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
            We couldn&apos;t start a session with the server. Check your connection and try again.
          </p>
        </div>
        <Button onClick={onRetry}>Retry</Button>
      </div>
    </div>
  )
}
