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

  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS || process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(
    ','
  ),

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
  if (!config.sessionCookieDomain) problems.push('SESSION_COOKIE_DOMAIN is required in production')
  if (!process.env.SESSION_SECRET_PEPPER || process.env.SESSION_SECRET_PEPPER === 'dev-only-insecure-pepper') {
    problems.push('SESSION_SECRET_PEPPER must be set to a strong, unique value in production')
  }
  if (!config.sessionCookieSecure) {
    problems.push('SESSION_COOKIE_SECURE must be true in production')
  }

  if (problems.length > 0) {
    throw new Error(`Invalid production configuration:\n- ${problems.join('\n- ')}`)
  }
}
