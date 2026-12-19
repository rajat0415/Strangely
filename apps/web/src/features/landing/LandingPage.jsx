import { useEffect, useState } from 'react'

import { fetchHealth } from '../../lib/api.js'

export function LandingPage() {
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    fetchHealth()
      .then(() => setApiStatus('online'))
      .catch(() => setApiStatus('offline'))
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface">
        Onda
      </h1>
      <p className="font-body text-body-lg text-light-on-surface-variant max-w-md">
        The world is one conversation away. Project foundation is running.
      </p>
      <span className="font-label text-label-md text-light-on-surface-variant">
        API status: {apiStatus}
      </span>
    </div>
  )
}
