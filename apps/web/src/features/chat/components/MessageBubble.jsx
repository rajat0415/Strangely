function formatTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function MessageBubble({ message }) {
  if (message.kind === 'system') {
    return (
      <div className="flex justify-center my-1">
        <span className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low border border-light-surface-container-highest px-3 py-1 rounded-full text-center">
          {message.text}
        </span>
      </div>
    )
  }

  const isOutgoing = message.kind === 'outgoing'

  return (
    <div className={`flex flex-col gap-1 ${isOutgoing ? 'items-end' : 'items-start'}`}>
      <div
        className={[
          'max-w-[82%] sm:max-w-[70%] px-4 py-2.5 rounded-lg transition-opacity',
          message.pending ? 'opacity-60' : 'opacity-100',
          isOutgoing
            ? 'rounded-br-sm bg-light-primary text-light-on-primary'
            : 'rounded-bl-sm bg-light-surface-container-low text-light-on-surface border border-light-surface-container-highest',
          message.failed ? 'border border-light-error' : '',
        ].join(' ')}
      >
        <p className="font-body text-body-md text-pretty whitespace-pre-wrap break-words">
          {message.text}
        </p>
      </div>
      <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums px-1">
        {message.failed ? 'Failed to send' : message.pending ? 'Sending…' : formatTime(message.timestamp)}
      </span>
    </div>
  )
}
