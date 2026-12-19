import { GENDER_IDENTITIES, GENDER_PREFERENCES, LOCATION_SCOPES } from '@anonymous-chat/shared'

export class MatchmakingValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'MatchmakingValidationError'
  }
}

/**
 * Validates and normalizes a client-supplied matchmaking payload. Never
 * trust gender/location merely because they arrived in a socket payload —
 * every field is checked against the shared enums/allowlist. Note `country`
 * is intentionally not read from here at all: it is resolved server-side
 * from the session's IP at session-creation time (see session.routes.js)
 * and attached by the caller (matchmaking.socket.js) instead, so a client
 * can never declare its own country. Throws MatchmakingValidationError
 * with a safe, generic message on any invalid input.
 */
export function validateMatchmakingAttributes(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new MatchmakingValidationError('Invalid matchmaking payload')
  }

  const { gender, wants, locationScope } = payload

  if (!GENDER_IDENTITIES.includes(gender)) {
    throw new MatchmakingValidationError('Invalid gender')
  }
  if (!GENDER_PREFERENCES.includes(wants)) {
    throw new MatchmakingValidationError('Invalid gender preference')
  }
  if (!LOCATION_SCOPES.includes(locationScope)) {
    throw new MatchmakingValidationError('Invalid location scope')
  }

  return { gender, wants, locationScope }
}
