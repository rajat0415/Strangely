# Architecture

## Monorepo layout

npm workspaces: `apps/web` (React/Vite/Tailwind), `apps/api` (Express/Socket.IO), `packages/shared` (constants shared by both).

## Backend modules (apps/api/src)

- `config/` — environment config (`index.js`, validated at startup via `validateConfig()`), the Redis client (`redis.js`), and the Mongoose connection (`database.js`).
- `infrastructure/redis/` — low-level Redis key builder and session read/write helpers. No business logic here.
- `modules/session/` — the anonymous session feature: crypto (id/secret generation, hashing), the service (create/validate/renew/end), cookie helpers, and the Express routes.
- `middleware/` — `attachSession` (runs on every request, populates `req.session` or `null`), `requireSession` (401s if absent), `csrfGuard` (403s state-changing requests missing a custom header).
- `sockets/` — `auth.js` (Socket.IO connection middleware), `ioRegistry.js` (lets HTTP routes reach the live `io` instance to disconnect sockets on session revocation), `presence.js` (live connected-socket counter, unrelated to chat).
- `modules/matchmaking/` — the Phase 4 matchmaking engine: pure compatibility rules (`matching.rules.js`), payload validation (`matchmaking.validation.js`), the Redis/Lua repository (`matchmaking.repository.js`), the two-phase matching engine (`matchmaking.engine.js`), the service layer that emits socket events (`matchmaking.service.js`), and the socket event handlers (`matchmaking.socket.js`). See `docs/matchmaking.md` for the full design.
- `modules/chat/` — the Phase 5 real-time chat engine: message validation (`chat.validation.js`), Redis helpers for room lookup/rate-limiting/dedup (`chat.repository.js`, `chat.keys.js`), the service layer (`chat.service.js`), and the socket event handlers (`chat.socket.js`). Deliberately has no room/membership keys of its own — see "Reuse by the chat module" in `docs/matchmaking.md`. Messages are never persisted; see `docs/security.md` for the retention policy.
- `config/socketAdapter.js` — attaches the Socket.IO Redis adapter so events reach sockets connected to other API instances; does not affect matchmaking correctness, which is already instance-independent (see `docs/matchmaking.md`).

## Session lifecycle (Phase 3)

1. Frontend calls `POST /api/session/init` with `credentials: 'include'` on app start.
2. Backend checks for an existing valid session cookie (`attachSession` middleware already ran). If valid, it renews and returns it (`status: 'restored'`). Otherwise it generates a new session id + secret, stores a hash of the secret in Redis under `session:{sessionId}` with a TTL, and sets an HttpOnly cookie containing `{sessionId}.{secret}`.
3. Every subsequent request carries that cookie; `attachSession` validates it against Redis on every request and populates `req.session`.
4. Socket.IO connections run the same validation in a connection middleware (`io.use(socketAuthMiddleware())`) before `connection` fires — an unauthenticated socket is rejected outright, not just "unauthenticated but connected."
5. `POST /api/session/end` deletes the Redis record, clears the cookie, and force-disconnects any live sockets for that session via a per-session Socket.IO room (`session:{sessionId}`).

See `docs/security.md` for the cryptographic design and threat model, and `docs/api-reference.md` and `docs/socket-events.md` for the wire format.

## Frontend bootstrap and refresh recovery

`apps/web/src/app/SessionGate.jsx` gates the whole app behind two sequential steps before any route renders:

1. `POST /api/session/init` (above) — until this resolves, a `FullScreenLoader` is shown instead of the router.
2. Once the session is ready, the socket connects, and then a one-time `matchmaking:state` query (see `docs/socket-events.md`) is sent to find out what this session is actually doing server-side right now — `idle`, `searching`, or `matched` (with `roomId`/`partner`). The result is written into `matchmaking.store.js` (its `recover()` action) before the router mounts.

This is what makes a page refresh survive correctly: since every route component (`SearchingPage.jsx`, `ChatPage.jsx`) already derives what to render purely from `matchmaking.store.js`'s state, and that state is now correctly populated *before* those components ever mount, their existing guards do the right thing with no route-specific refresh logic needed — `SearchingPage` only additionally checks "is a recovered search/match already active?" before deciding whether to call `matchmaking:start` itself (so a refresh never double-enqueues or re-triggers a duplicate `matchmaking:matched` broadcast).

Preferences (`apps/web/src/features/preferences/preferences.store.js`) persist to `localStorage` independently via zustand's `persist` middleware (already a part of the `zustand` dependency — no new package), so the gender/location selections on Landing also survive a refresh. Only those four plain fields are ever written — never chat messages or anything session/credential-related.

**Known limitation**: if the matched partner disconnects in the brief window while the page is actually reloading (between the old socket going away and the new one reconnecting), the live `matchmaking:partner-disconnected` push event can't be delivered, and the Redis-side `mm:state` for this session is already cleared by the time recovery queries it (same as any other "no longer matched" case) — so recovery reports `idle`, which routes the user to Landing rather than the dedicated "stranger disconnected" screen. This preserves the simpler, well-tested property that `idle` always means exactly "no active matchmaking state, go to Landing" (which is also what makes "expired session → Landing" work correctly) without adding new Redis-side state transitions to the already-atomic matchmaking Lua scripts.

## Why sessions live in Redis, not Mongo

Redis is the only required datastore for Phase 3 — anonymous sessions are inherently short-lived and high-churn, which is what Redis TTLs are for. MongoDB is connected but not load-bearing yet; it exists for Phase 6 moderation reports, which are the one thing in this app meant to persist. Mongo is explicitly optional in development (`MONGO_OPTIONAL=true`) so the rest of the stack stays testable without an Atlas cluster, but this is always logged loudly, never silently assumed.

## Multi-instance limitations (Phase 4 update)

As of Phase 4, the Socket.IO Redis adapter (`config/socketAdapter.js`) is attached at startup, so Socket.IO rooms and `disconnectSockets()`/`emit()` now work correctly across multiple API instances — `disconnectSessionSockets` and every matchmaking event broadcast reach sockets on any instance, not just the one that handled the request.

What's still instance-local:

- **The presence counter (`apps/api/src/sockets/presence.js`) is still an in-process integer.** Across multiple instances it would only reflect sockets connected to that instance, not a global total. Not addressed yet — would need a Redis counter.
- Redis itself (session storage, matchmaking state) has no such limitation — it's already the shared source of truth across any number of API instances, independent of the Redis adapter. See `docs/matchmaking.md`'s note on why the adapter and matchmaking atomicity are separate concerns.
