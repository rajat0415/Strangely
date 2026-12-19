import { User } from 'lucide-react'

export function ChatHeader({ stranger, status, actions }) {
  const isConnected = status === 'connected'

  return (
    <div className="sticky top-0 z-10 bg-light-surface-container-lowest border-b border-light-surface-container-high px-4 sm:px-6 py-3.5 sm:rounded-t-lg flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <div className="relative w-9 h-9 rounded-full bg-light-secondary-container border border-light-outline-variant flex items-center justify-center shrink-0">
          <User size={18} className="text-light-on-secondary-container" aria-hidden="true" />
          <span
            role="status"
            aria-label={isConnected ? 'Stranger online' : 'Stranger disconnected'}
            className={[
              'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-light-surface-container-lowest',
              isConnected ? 'bg-success' : 'bg-light-outline',
            ].join(' ')}
          />
        </div>

        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-title text-title-md text-light-on-surface truncate">Stranger</span>
            {/* Shown next to the name only on wider screens — on mobile the
                same info moves into the subtitle line below instead, so this
                row never has to compete with the action buttons for space. */}
            {stranger ? (
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-low border border-light-surface-container-highest shrink-0">
                <span aria-hidden="true" className="text-[13px] leading-none">
                  {stranger.flag}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  {stranger.country}
                </span>
              </span>
            ) : null}
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant truncate">
            {stranger ? (
              <span className="sm:hidden">
                {stranger.flag} {stranger.country} ·{' '}
              </span>
            ) : null}
            {isConnected ? 'Active now' : 'Connection ended'}
          </span>
        </div>
      </div>

      {actions}
    </div>
  )
}
