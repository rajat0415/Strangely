# Security

## Anonymous session design

- **Identifiers**: `sessionId` (128-bit, `crypto.randomBytes(16)`) and `secret` (256-bit, `crypto.randomBytes(32)`) — both from Node's CSPRNG, never `Math.random()`.
- **Bearer token**: the cookie value is `{sessionId}.{secret}`. `sessionId` is also the Redis key (`session:{sessionId}`) and is not secret by itself; `secret` is the actual credential.
- **Storage**: Redis stores `HMAC-SHA256(SESSION_SECRET_PEPPER, secret)`, never the raw secret. Validating a request recomputes the HMAC from the cookie's secret and compares it to the stored hash with `crypto.timingSafeEqual` (constant-time, not `===`). A leaked Redis dump alone cannot be replayed as a valid session.
- **Cookie**: `HttpOnly` (unreadable to page JS — mitigates XSS token theft), `SameSite=Lax` by default (`SESSION_COOKIE_SAME_SITE`), `Secure` in production (`SESSION_COOKIE_SECURE`, enforced by `validateConfig()`), scoped `path: '/'`, TTL-bound `maxAge`.
- The session token is **never** present in any JSON response body, URL, query string, or log line. Routes return only `sessionRef` (the non-secret `sessionId`), `createdAt`, `expiresAt`.

### Cookie config for cross-site deployments (no shared parent domain)

`docs/deployment.md`'s primary setup assumes the frontend and backend share a parent domain (`yourdomain.com` + `api.yourdomain.com`), using `SameSite=Lax` + a shared-parent `SESSION_COOKIE_DOMAIN`. If instead the frontend and backend are on genuinely unrelated domains — e.g. a free `*.vercel.app` frontend and a free `*.onrender.com` backend, which is the common path for a side project before buying a custom domain — that setup does **not** work: `SameSite=Lax` cookies are only sent on top-level navigations, never on cross-site `fetch`/XHR/Socket.IO handshakes, so session init would silently never see the cookie.

For that topology instead set:

```
SESSION_COOKIE_SAME_SITE=none
SESSION_COOKIE_SECURE=true
SESSION_COOKIE_DOMAIN=        # left blank — no parent domain to scope to
FRONTEND_ORIGIN=https://your-app.vercel.app
CORS_ORIGINS=https://your-app.vercel.app
```

`validateConfig()` enforces this distinction: it requires `SESSION_COOKIE_DOMAIN` only when `SESSION_COOKIE_SAME_SITE=lax`, and allows it blank when `SESSION_COOKIE_SAME_SITE=none` (which still requires `SESSION_COOKIE_SECURE=true`, already enforced separately). `SameSite=None` is a genuine, intentional cross-site cookie — the CSRF mitigation (`X-Requested-With` header check, see below) carries more weight in this topology than in the shared-parent-domain one, since `SameSite=Lax`'s own partial CSRF protection no longer applies at all.

## IP-based country detection

- **`country` is always server-resolved, never client-declared.** It is determined exactly once per session, at `POST /api/session/init`, from the visitor's real IP, and stored on the session record in Redis for that session's whole lifetime. Nothing a client sends afterwards (matchmaking payload or otherwise) can set or override it — `matchmaking.validation.js` doesn't even read a `country` field from the socket payload anymore.
- **Trusted-proxy IP extraction**: Render places exactly one reverse-proxy hop in front of the app, so `app.js` sets `app.set('trust proxy', 1)`. This makes Express's `req.ip` resolve to the single `X-Forwarded-For` entry Render's own edge appends — the real visitor IP — while ignoring/ not over-trusting any additional entries a client may have prepended further back in the header. We never parse `X-Forwarded-For` ourselves; we rely on Express/`proxy-addr`'s standard, well-tested handling of the `trust proxy` setting instead of hand-rolling header parsing.
- **Private/loopback IPs are never geolocated.** `infrastructure/geo/clientIp.js`'s `getClientIp()` rejects loopback, RFC 1918, link-local, and unique-local addresses (and unwraps IPv4-mapped IPv6) before anything is handed to the geolocation lookup — this also means local development (where there's no real reverse proxy and no forwarded header) always resolves to `null`, never a fake "detected" country.
- **No hardcoded fallback.** `infrastructure/geo/geolocate.js`'s `resolveCountryFromIp()` uses `geoip-lite`'s bundled offline database (no outbound network call, no third-party API, no API key — the IP never leaves the process) and returns `null` whenever the IP is missing, private, or not found in the database. It never falls back to `'US'` or any other default.
- **The curated `COUNTRIES`/`COUNTRY_CODES` list in `@anonymous-chat/shared` is a small UI subset for the frontend's "same country" dropdown only** (8 countries) — it must not be used to validate or filter real geolocation results, or most of the real world (including India) would incorrectly resolve to `null`. `resolveCountryFromIp()` instead validates against the real ISO 3166-1 alpha-2 format.
- **The visitor's IP itself is never stored, logged, or exposed** — only the resolved two-letter country code is kept, and even that never appears in any `/api/session/*` HTTP response body; it's only ever sent to the *other* participant in a match, as `partner.country`, exactly as before.
- `matching.rules.js`'s `isLocationCompatible()` treats a `null` country (geolocation failed/unknown) as never compatible with "same country" matching — two sessions with unknown countries are not treated as "the same country."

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

- Every field in a `matchmaking:start` payload (`gender`, `wants`, `locationScope`) is validated against the shared enums/allowlist (`matchmaking.validation.js`) before touching Redis — the payload is never trusted merely because it arrived over an authenticated socket. Invalid payloads reject with a generic `INVALID_PAYLOAD` ack, never a message describing which field or why. `country` is deliberately **not** read from this payload at all — see "IP-based country detection" above.
- Matchmaking socket events never carry a session id in their payload; every handler reads `socket.data.session.sessionId` from the Phase 3 auth middleware. A client cannot start or cancel on behalf of another session.
- `matchmaking:matched` only ever sends the partner's `country` — never a session id, secret, IP address, or precise location. See `docs/matchmaking.md`.

## Chat authorization and message handling (Phase 5)

- **Room ids are never authorization credentials.** `chat:send` and the typing events carry no room id, recipient id, or sender id in their payload at all — there is nothing for a client to forge. Every chat operation resolves sender identity from `socket.data.session`, then looks up that session's current room/partner from the same Redis state Phase 4's matchmaking engine already maintains (`mm:state:{sessionId}`). A session with no active matched room cannot send or receive, full stop — there is no "join this room" step for a client to perform.
- **Message payload validation**: `text` must be a non-empty string after trimming (whitespace-only is rejected as `EMPTY_MESSAGE`, never silently accepted), capped at 2000 characters (rejected as `MESSAGE_TOO_LONG`, never truncated), and `clientMessageId` must be a short non-empty string. Any field beyond `text`/`clientMessageId` — e.g. an attempted `roomId` or `senderId` — makes the whole payload `INVALID_PAYLOAD`.
- **Sender/recipient/timestamp are never trusted from the client.** All three are resolved server-side in `chat.service.js`: sender from the authenticated socket, recipient from the Redis room lookup, timestamp from `Date.now()` at the moment the server accepts the message.
- **Per-session rate limiting**: a Redis-backed sliding-window counter (`chat:ratelimit:{sessionId}`, default 20 messages / 10 seconds, configurable) rejects further sends with `RATE_LIMITED` once exceeded, independent of any other session's limit.
- **Duplicate-safe retries**: a `(sessionId, clientMessageId)` pair is remembered for a short TTL (default 120s) via `SET NX`; retrying the same id after a successful send is accepted again (so the retry's own ack resolves) but is not re-delivered to the partner, preventing duplicate messages from a client that resends after a dropped ack.
- **Nothing is logged, and nothing is permanently persisted.** Message bodies never appear in server logs (only error *codes* are logged, e.g. `[chat] send failed: ...` logs the exception message, not message content) and are never written to MongoDB or any other durable store. They are held temporarily in Redis — see the retention policy below — never in any permanent datastore.
- **History access is as strictly authorized as sending.** `chat:history` carries no payload fields at all; room membership for the fetch is derived the exact same way as `chat:send` (the authenticated session's own `mm:state` lookup), so a session with no active room gets an empty history, and there is no room id anywhere in the request for an unrelated session to forge its way into someone else's conversation.

### Message retention policy

Chat messages are **ephemeral, not permanent**: delivered over Socket.IO, held in the frontend's in-memory Zustand store (`chat.store.js`) for the duration of the active conversation, and also held **temporarily** server-side in Redis (`chat:history:{roomId}`, a capped, TTL'd list — see `docs/matchmaking.md`) solely so a reconnecting participant can recover the conversation after a page refresh. They are never written to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or any backend datastore, and the Redis copy does not outlive the room: it is deleted in the same atomic step as the room itself (Next, End Chat, partner disconnect, or session revocation), with its TTL only as a safety net for an abandoned/expired room. Leaving the chat screen clears the frontend's in-memory message list; once the room has ended, there is no way to recover that conversation's messages, by design — this is a privacy property of the product, not a missing feature.

## Rate limiting

`POST /api/session/init` is rate-limited per IP (`express-rate-limit`, default 20 requests / 5 minutes, configurable via `SESSION_INIT_RATE_LIMIT_MAX` / `_WINDOW_MS`) to blunt session-creation abuse / Redis exhaustion.

## Safe error handling

- The global error handler (`middleware/errorHandler.js`) never leaks stack traces or internal messages for 5xx errors — it returns a generic `Internal server error` and logs the detail server-side only.
- `validateToken()` collapses every failure mode (malformed token, unknown id, wrong secret, expired) to the same `null` / 401, so clients can't distinguish "no such session" from "wrong secret" from "expired" (timing differences are also minimized by always doing the same Redis read + constant-time compare on the hot path).
- Redis/Mongo connection errors are logged without credentials (only `err.code`/`err.message`, never the connection string).

## Known limitations / not yet done

- The Socket.IO Redis adapter is now attached (Phase 4), so session revocation and matchmaking events work correctly across multiple backend instances. The presence counter is still in-process only (see `docs/architecture.md`).
- The matchmaking Redis key design is not Redis Cluster safe (see `docs/matchmaking.md`) — fine for a single-node Redis instance, not yet Cluster-ready. Chat's two new keys (`chat:ratelimit:*`, `chat:dedup:*`) share this limitation.
- Chat message ordering relies on each message's server-assigned timestamp and Socket.IO's own per-socket delivery order; there is no global per-room sequence number, so under significant clock drift across multiple API instances (see `docs/architecture.md`), interleaved messages from both participants could theoretically display slightly out of true send order. Not an issue on a single instance or in normal multi-instance operation (clocks are expected to be NTP-synced).
- Typing indicators are rate-limited only by the frontend's own debounce (a `chat:typing`/`chat:typing-stop` pair per pause in typing, not per keystroke) — there is no server-side throttle on these specifically, since they carry no persisted state and a malicious client spamming them only affects its own partner's UI, not Redis or other sessions.
- No abuse detection beyond the per-IP rate limit on `/session/init` (e.g. no device fingerprinting, no CAPTCHA).
- `X-Requested-With` CSRF mitigation is a lightweight stopgap, not a full CSRF-token implementation — revisit before adding higher-stakes state-changing endpoints.
- Mongoose/MongoDB is optional in development by design; make sure `MONGO_OPTIONAL` is unset (or false) and `MONGODB_URI` is a real Atlas URI before relying on it in any shared/staging environment.
