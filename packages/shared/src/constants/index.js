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
    MATCHMAKING_STATE: 'matchmaking:state',
    CHAT_SEND: 'chat:send',
    CHAT_HISTORY: 'chat:history',
    CHAT_TYPING: 'chat:typing',
    CHAT_TYPING_STOP: 'chat:typing-stop',
    MODERATION_REPORT: 'moderation:report',
  },
  SERVER: {
    SESSION_READY: 'session:ready',
    MATCHMAKING_SEARCHING: 'matchmaking:searching',
    MATCHMAKING_MATCHED: 'matchmaking:matched',
    MATCHMAKING_CANCELLED: 'matchmaking:cancelled',
    MATCHMAKING_PARTNER_DISCONNECTED: 'matchmaking:partner-disconnected',
    MATCHMAKING_ERROR: 'matchmaking:error',
    CHAT_MESSAGE: 'chat:message',
    CHAT_PARTNER_TYPING: 'chat:partner-typing',
    CHAT_PARTNER_TYPING_STOP: 'chat:partner-typing-stop',
    CHAT_ERROR: 'chat:error',
    MODERATION_REPORT_RESULT: 'moderation:report-result',
    ERROR: 'error',
  },
}

/** Room-ending (end chat / partner left) reuses
 * MATCHMAKING_CANCELLED / MATCHMAKING_PARTNER_DISCONNECTED rather than a
 * parallel CHAT_ENDED/CHAT_PARTNER_DISCONNECTED pair — the room lifecycle
 * (Redis release + notify) is matchmaking's responsibility, and chat has
 * nothing more specific to say when it ends. See docs/socket-events.md. */

export const MESSAGE_MAX_LENGTH = 2000
