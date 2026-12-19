import { describe, expect, it } from 'vitest'

import { ChatError, validateChatMessage } from './chat.validation.js'

function expectThrows(payload, code) {
  try {
    validateChatMessage(payload)
    throw new Error('expected validateChatMessage to throw')
  } catch (err) {
    expect(err).toBeInstanceOf(ChatError)
    expect(err.code).toBe(code)
  }
}

describe('validateChatMessage', () => {
  it('accepts a normal message and trims whitespace', () => {
    const result = validateChatMessage({ text: '  hello there  ', clientMessageId: 'abc123' })
    expect(result).toEqual({ text: 'hello there', clientMessageId: 'abc123' })
  })

  it('rejects a missing payload', () => {
    expectThrows(undefined, 'INVALID_PAYLOAD')
    expectThrows(null, 'INVALID_PAYLOAD')
    expectThrows('not an object', 'INVALID_PAYLOAD')
  })

  it('rejects unexpected extra fields', () => {
    expectThrows({ text: 'hi', clientMessageId: 'a', roomId: 'forged-room' }, 'INVALID_PAYLOAD')
    expectThrows({ text: 'hi', clientMessageId: 'a', senderId: 'forged-sender' }, 'INVALID_PAYLOAD')
  })

  it('rejects a non-string text field', () => {
    expectThrows({ text: 123, clientMessageId: 'a' }, 'INVALID_PAYLOAD')
    expectThrows({ text: null, clientMessageId: 'a' }, 'INVALID_PAYLOAD')
  })

  it('rejects an empty message', () => {
    expectThrows({ text: '', clientMessageId: 'a' }, 'EMPTY_MESSAGE')
  })

  it('rejects a whitespace-only message', () => {
    expectThrows({ text: '   \n\t  ', clientMessageId: 'a' }, 'EMPTY_MESSAGE')
  })

  it('rejects a message over the maximum length, without truncating it', () => {
    const tooLong = 'a'.repeat(2001)
    expectThrows({ text: tooLong, clientMessageId: 'a' }, 'MESSAGE_TOO_LONG')
  })

  it('accepts a message at exactly the maximum length', () => {
    const atLimit = 'a'.repeat(2000)
    const result = validateChatMessage({ text: atLimit, clientMessageId: 'a' })
    expect(result.text).toHaveLength(2000)
  })

  it('rejects a missing or malformed clientMessageId', () => {
    expectThrows({ text: 'hi' }, 'INVALID_PAYLOAD')
    expectThrows({ text: 'hi', clientMessageId: '' }, 'INVALID_PAYLOAD')
    expectThrows({ text: 'hi', clientMessageId: 123 }, 'INVALID_PAYLOAD')
    expectThrows({ text: 'hi', clientMessageId: 'x'.repeat(101) }, 'INVALID_PAYLOAD')
  })
})
