export const GENDER_PREFERENCES = ['everyone', 'men', 'women']

export const LOCATION_SCOPES = ['worldwide', 'same_country']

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
    CHAT_MESSAGE: 'chat:message',
    CHAT_PARTNER_DISCONNECTED: 'chat:partner-disconnected',
    CHAT_ENDED: 'chat:ended',
    MODERATION_REPORT_RESULT: 'moderation:report-result',
    ERROR: 'error',
  },
}

export const MESSAGE_MAX_LENGTH = 1000
