import { Flag, Shuffle } from 'lucide-react'

import { Button } from '../../../components/ui/Button.jsx'
import { IconButton } from '../../../components/ui/IconButton.jsx'

export function ChatActions({ onNext, onDisconnect, onReport, disabled }) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      <Button size="sm" onClick={onNext} disabled={disabled}>
        <Shuffle size={16} aria-hidden="true" />
        Next
      </Button>
      <Button size="sm" variant="secondary" onClick={onDisconnect}>
        <span className="sm:hidden">End</span>
        <span className="hidden sm:inline">End chat</span>
      </Button>
      <IconButton label="Report stranger" icon={Flag} onClick={onReport} />
    </div>
  )
}
