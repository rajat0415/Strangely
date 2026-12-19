import { MESSAGE_MAX_LENGTH } from '@anonymous-chat/shared'

export class ChatError extends Error {
  constructor(code) {
    super(code)
    this.name = 'ChatError'
    this.code = code
  }
}

const ALLOWED_PAYLOAD_KEYS = ['text', 'clientMessageId']

/**
 * Validates a chat:send payload. Never trusts sender/recipient/room/
 * timestamp from the client — this only validates the message content
 * itself; sender/recipient/room are always resolved server-side from the
 * authenticated socket's session state.
 */
export function validateChatMessage(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ChatError('INVALID_PAYLOAD')
  }

  const extraKeys = Object.keys(payload).filter((key) => !ALLOWED_PAYLOAD_KEYS.includes(key))
  if (extraKeys.length > 0) {
    throw new ChatError('INVALID_PAYLOAD')
  }

  const { text, clientMessageId } = payload

  if (typeof text !== 'string') {
    throw new ChatError('INVALID_PAYLOAD')
  }

  const trimmed = text.trim()
  if (trimmed.length === 0) {
    throw new ChatError('EMPTY_MESSAGE')
  }
  // Reject rather than silently truncate — the raw (untrimmed) length is
  // what the client's own maxLength should already prevent, but the server
  // never trusts that.
  if (trimmed.length > MESSAGE_MAX_LENGTH) {
    throw new ChatError('MESSAGE_TOO_LONG')
  }

  if (typeof clientMessageId !== 'string' || clientMessageId.length === 0 || clientMessageId.length > 100) {
    throw new ChatError('INVALID_PAYLOAD')
  }

  return { text: trimmed, clientMessageId }
}
