// Runs before any test file imports app code, so config/index.js (which
// reads these at import time) sees test values instead of .env/.env.example
// defaults. Requires a local Redis reachable at REDIS_URL / db 15 — tests
// never fall back to an in-memory stand-in, per the session storage design.
process.env.NODE_ENV = 'test'
process.env.REDIS_URL = process.env.REDIS_URL_TEST || 'redis://localhost:6379/15'
process.env.MONGO_OPTIONAL = 'true'
process.env.MONGODB_URI = ''
process.env.FRONTEND_ORIGIN = 'http://localhost:5173'
process.env.SESSION_SECRET_PEPPER = 'test-pepper-not-for-production'
process.env.SESSION_COOKIE_SECURE = 'false'
