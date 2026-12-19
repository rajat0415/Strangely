import { useState } from 'react'
import { ArrowUp } from 'lucide-react'

import { MESSAGE_MAX_LENGTH } from '@anonymous-chat/shared'

export function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setValue('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="sticky bottom-0 bg-light-surface-container-lowest border-t border-light-surface-container-high px-4 sm:px-6 py-3.5 sm:rounded-b-lg flex items-center gap-2.5"
    >
      <label htmlFor="message-input" className="sr-only">
        Write a message
      </label>
      <input
        id="message-input"
        type="text"
        autoComplete="off"
        maxLength={MESSAGE_MAX_LENGTH}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        placeholder={disabled ? 'Stranger disconnected' : 'Write a message...'}
        className="flex-1 px-3.5 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:outline-none focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change disabled:opacity-60"
      />
      <button
        type="submit"
        aria-label="Send message"
        disabled={disabled || !value.trim()}
        className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ArrowUp size={18} aria-hidden="true" />
      </button>
    </form>
  )
}
