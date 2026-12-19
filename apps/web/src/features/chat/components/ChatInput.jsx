import { useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'

import { MESSAGE_MAX_LENGTH } from '@anonymous-chat/shared'

const TYPING_STOP_DELAY_MS = 2000

export function ChatInput({ onSend, onTyping, onTypingStop, disabled }) {
  const [value, setValue] = useState('')
  const typingStopTimeoutRef = useRef(null)

  function clearTypingStopTimer() {
    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current)
      typingStopTimeoutRef.current = null
    }
  }

  function handleChange(e) {
    setValue(e.target.value)

    if (e.target.value.trim()) {
      onTyping?.()
      clearTypingStopTimer()
      typingStopTimeoutRef.current = setTimeout(() => {
        onTypingStop?.()
      }, TYPING_STOP_DELAY_MS)
    } else {
      clearTypingStopTimer()
      onTypingStop?.()
    }
  }

  function submit() {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    clearTypingStopTimer()
    onTypingStop?.()
    onSend(trimmed)
    setValue('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    submit()
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="sticky bottom-0 bg-light-surface-container-lowest border-t border-light-surface-container-high px-4 sm:px-6 py-3.5 sm:rounded-b-lg flex items-end gap-2.5"
    >
      <label htmlFor="message-input" className="sr-only">
        Write a message
      </label>
      <textarea
        id="message-input"
        rows={1}
        autoComplete="off"
        maxLength={MESSAGE_MAX_LENGTH}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={disabled ? 'Stranger disconnected' : 'Write a message... (Shift+Enter for a new line)'}
        className="flex-1 resize-none max-h-32 px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:outline-none focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary transition-colors duration-state-change disabled:opacity-60"
      />
      <button
        type="submit"
        aria-label="Send message"
        disabled={disabled || !value.trim()}
        className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ArrowUp size={18} aria-hidden="true" />
      </button>
    </form>
  )
}
