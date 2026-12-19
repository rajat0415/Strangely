export const GENDER_PREFERENCES = ['everyone', 'men', 'women']

/** Self-declared gender, distinct from GENDER_PREFERENCES (who a user wants
 * to be matched with). 'other' covers anyone who isn't 'man' or 'woman';
 * it is only ever matched by the 'everyone' preference — see
 * apps/api/src/modules/matchmaking/matching.rules.js. */
export const GENDER_IDENTITIES = ['man', 'woman', 'other']

export const LOCATION_SCOPES = ['worldwide', 'same_country']

/** Curated subset, not the full ISO-3166 list — shared by frontend (as
 * selectable options) and backend (as the server-side validation allowlist)
 * so a client can never submit a country the server doesn't recognize. */
export const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'JP', name: 'Japan' },
  { code: 'DE', name: 'Germany' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'BR', name: 'Brazil' },
  { code: 'CA', name: 'Canada' },
  { code: 'FR', name: 'France' },
  { code: 'KR', name: 'South Korea' },
]

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code)

export const SOCKET_EVENTS = {
  CLIENT: {
    SESSION_INIT: 'session:init',
    MATCHMAKING_START: 'matchmaking:start',
    MATCHMAKING_CANCEL: 'matchmaking:cancel',
    CHAT_SEND: 'chat:send',
    CHAT_NEXT: 'chat:next',
    CHAT_DISCONNECT: 'chat:disconnect',
    MODERATION_REPORT: 'moderation:report',
    MODERATION_BLOCK: 'moderation:block',
  },
  SERVER: {
    SESSION_READY: 'session:ready',
    MATCHMAKING_SEARCHING: 'matchmaking:searching',
    MATCHMAKING_MATCHED: 'matchmaking:matched',
    MATCHMAKING_CANCELLED: 'matchmaking:cancelled',
    MATCHMAKING_PARTNER_DISCONNECTED: 'matchmaking:partner-disconnected',
    MATCHMAKING_ERROR: 'matchmaking:error',
    CHAT_MESSAGE: 'chat:message',
    CHAT_PARTNER_DISCONNECTED: 'chat:partner-disconnected',
    CHAT_ENDED: 'chat:ended',
    MODERATION_REPORT_RESULT: 'moderation:report-result',
    ERROR: 'error',
  },
}

export const MESSAGE_MAX_LENGTH = 1000
