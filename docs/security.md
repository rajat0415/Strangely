# Security

## Anonymous session design

- **Identifiers**: `sessionId` (128-bit, `crypto.randomBytes(16)`) and `secret` (256-bit, `crypto.randomBytes(32)`) — both from Node's CSPRNG, never `Math.random()`.
- **Bearer token**: the cookie value is `{sessionId}.{secret}`. `sessionId` is also the Redis key (`session:{sessionId}`) and is not secret by itself; `secret` is the actual credential.
- **Storage**: Redis stores `HMAC-SHA256(SESSION_SECRET_PEPPER, secret)`, never the raw secret. Validating a request recomputes the HMAC from the cookie's secret and compares it to the stored hash with `crypto.timingSafeEqual` (constant-time, not `===`). A leaked Redis dump alone cannot be replayed as a valid session.
- **Cookie**: `HttpOnly` (unreadable to page JS — mitigates XSS token theft), `SameSite=Lax` by default (`SESSION_COOKIE_SAME_SITE`), `Secure` in production (`SESSION_COOKIE_SECURE`, enforced by `validateConfig()`), scoped `path: '/'`, TTL-bound `maxAge`.
- The session token is **never** present in any JSON response body, URL, query string, or log line. Routes return only `sessionRef` (the non-secret `sessionId`), `createdAt`, `expiresAt`.

## CORS vs CSRF

CORS controls which origins JavaScript can read cross-origin responses from — it does **not** stop a cross-site `<form>` POST or `fetch()` with `mode: 'no-cors'` from firing with the browser's cookies attached. As defense-in-depth beyond `SameSite=Lax`:

- `POST /api/session/init` and `POST /api/session/end` require a custom header, `X-Requested-With: strangely` (`middleware/csrfGuard.js`). A plain cross-site form submission cannot set custom headers; a cross-site `fetch()` that tries to would trigger a CORS preflight that our origin allowlist rejects.
- This is appropriate for the current blast radius (creating/ending an anonymous, unprivileged session). If a future phase adds a state-changing action with real consequences (e.g. a report that gets acted on), prefer a proper synchronizer-token pattern instead of relying solely on this header.

## Socket.IO authentication

- A socket is **not** considered authenticated merely by connecting. `io.use(socketAuthMiddleware())` runs before the `connection` event and validates the session cookie from the handshake (`socket.handshake.headers.cookie`), the same way HTTP requests are validated — same Redis-backed `validateToken()`.
- An invalid/missing/expired session rejects the connection with `connect_error` (`UNAUTHORIZED`) before any handler runs.
- Session identifiers are never read from socket event payloads — only from the authenticated handshake, attached to `socket.data.session`.
- On revocation (`/session/end`), the session's sockets are force-disconnected via a per-session room, so an already-established socket cannot keep using a revoked session.

## Matchmaking input validation

- Every field in a `matchmaking:start` payload (`gender`, `wants`, `locationScope`, `country`) is validated against the shared enums/allowlist (`matchmaking.validation.js`) before touching Redis — the payload is never trusted merely because it arrived over an authenticated socket. Invalid payloads reject with a generic `INVALID_PAYLOAD` ack, never a message describing which field or why.
- Matchmaking socket events never carry a session id in their payload; every handler reads `socket.data.session.sessionId` from the Phase 3 auth middleware. A client cannot start, cancel, or block on behalf of another session.
- `matchmaking:matched` only ever sends the partner's `country` — never a session id, secret, IP address, or precise location. See `docs/matchmaking.md`.

## Rate limiting

`POST /api/session/init` is rate-limited per IP (`express-rate-limit`, default 20 requests / 5 minutes, configurable via `SESSION_INIT_RATE_LIMIT_MAX` / `_WINDOW_MS`) to blunt session-creation abuse / Redis exhaustion.

## Safe error handling

- The global error handler (`middleware/errorHandler.js`) never leaks stack traces or internal messages for 5xx errors — it returns a generic `Internal server error` and logs the detail server-side only.
- `validateToken()` collapses every failure mode (malformed token, unknown id, wrong secret, expired) to the same `null` / 401, so clients can't distinguish "no such session" from "wrong secret" from "expired" (timing differences are also minimized by always doing the same Redis read + constant-time compare on the hot path).
- Redis/Mongo connection errors are logged without credentials (only `err.code`/`err.message`, never the connection string).

## Known limitations / not yet done

- The Socket.IO Redis adapter is now attached (Phase 4), so session revocation and matchmaking events work correctly across multiple backend instances. The presence counter is still in-process only (see `docs/architecture.md`).
- The matchmaking Redis key design is not Redis Cluster safe (see `docs/matchmaking.md`) — fine for a single-node Redis instance, not yet Cluster-ready.
- No abuse detection beyond the per-IP rate limit on `/session/init` (e.g. no device fingerprinting, no CAPTCHA).
- `X-Requested-With` CSRF mitigation is a lightweight stopgap, not a full CSRF-token implementation — revisit before adding higher-stakes state-changing endpoints.
- Mongoose/MongoDB is optional in development by design; make sure `MONGO_OPTIONAL` is unset (or false) and `MONGODB_URI` is a real Atlas URI before relying on it in any shared/staging environment.
