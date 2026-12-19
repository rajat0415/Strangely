import { useEffect, useRef } from 'react'

import { MessageBubble } from './MessageBubble.jsx'

export function MessageList({ messages, loading }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
      className="flex-1 px-4 sm:px-6 py-6 flex flex-col gap-4 overflow-y-auto"
    >
      {loading ? (
        <p className="font-body text-body-sm text-light-on-surface-variant text-center my-auto">
          Reconnecting to your conversation…
        </p>
      ) : messages.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant text-center my-auto">
          No messages yet.
        </p>
      ) : (
        messages.map((message) => <MessageBubble key={message.id} message={message} />)
      )}
      <div ref={bottomRef} />
    </div>
  )
}
