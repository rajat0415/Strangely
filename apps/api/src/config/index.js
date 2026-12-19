import 'dotenv/config'

function parseBool(value, fallback) {
  if (value === undefined) return fallback
  return value === 'true' || value === '1'
}

const nodeEnv = process.env.NODE_ENV || 'development'
const isProduction = nodeEnv === 'production'

export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv,
  isProduction,

  frontendOrigin: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').trim(),
  // Trimmed and filtered so a stray trailing space/newline in one env var
  // (easy to introduce via a dashboard's textarea-style input) can't silently
  // make an otherwise-correct origin fail to match the Origin header exactly.
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  mongoUri: process.env.MONGODB_URI || '',
  mongoOptional: parseBool(process.env.MONGO_OPTIONAL, !isProduction),

  sessionTtlSeconds: Number(process.env.SESSION_TTL) || 30 * 60,
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'strangely_sid',
  sessionCookieDomain: process.env.SESSION_COOKIE_DOMAIN || '',
  sessionCookieSecure: parseBool(process.env.SESSION_COOKIE_SECURE, isProduction),
  sessionCookieSameSite: process.env.SESSION_COOKIE_SAME_SITE || 'lax',
  sessionSecretPepper: process.env.SESSION_SECRET_PEPPER || 'dev-only-insecure-pepper',

  sessionInitRateLimitMax: Number(process.env.SESSION_INIT_RATE_LIMIT_MAX) || 20,
  sessionInitRateLimitWindowMs: Number(process.env.SESSION_INIT_RATE_LIMIT_WINDOW_MS) || 5 * 60 * 1000,

  // How long a waiting-queue entry is considered fresh before it's treated
  // as abandoned and pruned during the next scan that touches it.
  matchmakingQueueTtlSeconds: Number(process.env.MATCHMAKING_QUEUE_TTL_SECONDS) || 120,
  // How long a reserved room's Redis records live as a safety net — explicit
  // end/disconnect cleans up immediately regardless of this TTL.
  matchmakingRoomTtlSeconds: Number(process.env.MATCHMAKING_ROOM_TTL_SECONDS) || 60 * 60,
  // How long two sessions are excluded from re-matching after their room ends.
  matchmakingCooldownSeconds: Number(process.env.MATCHMAKING_COOLDOWN_SECONDS) || 30,
  // Bounded scan size when reading the waiting queue (never an unbounded scan).
  matchmakingCandidateScanLimit: Number(process.env.MATCHMAKING_CANDIDATE_SCAN_LIMIT) || 50,
  // Max candidates handed to the atomic reservation script per attempt.
  matchmakingShortlistLimit: Number(process.env.MATCHMAKING_SHORTLIST_LIMIT) || 10,

  // Per-session sliding-window message rate limit (chat:send).
  chatRateLimitMaxMessages: Number(process.env.CHAT_RATE_LIMIT_MAX_MESSAGES) || 20,
  chatRateLimitWindowSeconds: Number(process.env.CHAT_RATE_LIMIT_WINDOW_SECONDS) || 10,
  // How long a (sessionId, clientMessageId) pair is remembered to make
  // retried chat:send calls safe to resend without double-delivery.
  chatMessageDedupTtlSeconds: Number(process.env.CHAT_MESSAGE_DEDUP_TTL_SECONDS) || 120,

  // Temporary server-side history for an active room — long enough to
  // survive a refresh, never meant to outlive the room itself (explicit
  // end/disconnect deletes it immediately; this is only a safety-net TTL).
  chatHistoryTtlSeconds: Number(process.env.CHAT_HISTORY_TTL_SECONDS) || 60 * 60,
  // Bounds Redis memory per room regardless of how long/chatty a conversation
  // gets — oldest messages are trimmed first, newest are always kept.
  chatHistoryMaxMessages: Number(process.env.CHAT_HISTORY_MAX_MESSAGES) || 500,
}

/**
 * Fails fast at startup instead of silently running with insecure or
 * missing production configuration. Call this once, before the server
 * starts listening.
 */
export function validateConfig() {
  if (!config.isProduction) return

  const problems = []

  if (!process.env.REDIS_URL) problems.push('REDIS_URL is required in production')
  if (!config.mongoUri) problems.push('MONGODB_URI is required in production')
  if (!process.env.FRONTEND_ORIGIN) problems.push('FRONTEND_ORIGIN is required in production')
  if (!process.env.SESSION_SECRET_PEPPER || process.env.SESSION_SECRET_PEPPER === 'dev-only-insecure-pepper') {
    problems.push('SESSION_SECRET_PEPPER must be set to a strong, unique value in production')
  }
  if (!config.sessionCookieSecure) {
    problems.push('SESSION_COOKIE_SECURE must be true in production')
  }

  // Two valid production topologies:
  // 1. Frontend and backend share a parent domain (SESSION_COOKIE_SAME_SITE=lax,
  //    SESSION_COOKIE_DOMAIN=.yourdomain.com) — the default/recommended setup.
  // 2. Frontend and backend are on genuinely unrelated domains (e.g. a
  //    *.vercel.app frontend + a *.onrender.com backend, no shared parent) —
  //    requires SESSION_COOKIE_SAME_SITE=none (Lax cookies are never sent on
  //    cross-site fetch/XHR/WebSocket handshakes, only top-level navigations)
  //    and SESSION_COOKIE_DOMAIN left blank, since there's no parent domain to
  //    scope it to.
  if (config.sessionCookieSameSite === 'lax' && !config.sessionCookieDomain) {
    problems.push(
      'SESSION_COOKIE_DOMAIN is required in production when SESSION_COOKIE_SAME_SITE=lax. ' +
        'If the frontend and backend are on unrelated domains with no shared parent, set ' +
        'SESSION_COOKIE_SAME_SITE=none instead and leave SESSION_COOKIE_DOMAIN blank.'
    )
  }

  if (problems.length > 0) {
    throw new Error(`Invalid production configuration:\n- ${problems.join('\n- ')}`)
  }
}
