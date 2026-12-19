# Strangely — Anonymous Random Chat

Anonymous, no-signup, random text chat. npm-workspaces monorepo: `apps/web` (React/Vite/Tailwind), `apps/api` (Express/Socket.IO), `packages/shared`.

## Status: Phase 5 complete (real-time chat)

What's working:
- **Phase 1** — monorepo foundation, health endpoint, frontend/backend wired together.
- **Phase 2** — full frontend UI (landing, searching, chat, disconnected, report modal, terms/privacy), originally built against isolated mock matchmaking/chat/moderation services. The mock matchmaking service is still kept (unused) for reference/testing; the mock chat service has been fully replaced by real chat as of Phase 5.
- **Phase 3** — real anonymous sessions: `POST /api/session/init`, `GET /api/session/me`, `POST /api/session/end`, backed by Redis (HttpOnly/SameSite cookie, HMAC-hashed secret, TTL + renewal). Socket.IO connections now require a valid session to connect at all. MongoDB is connected but only used as infrastructure for Phase 6; it's optional in development. Frontend initializes a real session on load (`SessionGate`) before rendering the app, with loading/error states.
- **Phase 4** — real Redis-backed matchmaking: mutual gender/location preference matching, atomic reservation via Redis Lua scripts (no double-booking under concurrency), recently-matched cooldown, block-aware exclusion, and a Socket.IO Redis adapter for cross-instance event delivery. See `docs/matchmaking.md`.
- **Phase 5** — real-time, ephemeral chat: both participants in a matched room can exchange text messages over Socket.IO (`chat:send`/`chat:message`), with typing indicators, server-side validation (2000 char max, no silent truncation), per-session rate limiting, and duplicate-safe retries. Room authorization is derived entirely from the existing Phase 4 matchmaking state — there is no room id in any chat payload for a client to forge. Messages exist only in memory for the active conversation and are never persisted anywhere. The `/searching` screen now navigates straight to the real `/chat` screen on a match; `/matched` is kept only as a redirect safety net. See `docs/socket-events.md` and `docs/security.md`.
- A live "online" count on the landing/searching screens, pushed from the server over `presence:count` whenever an authenticated socket connects/disconnects.

Not yet implemented (later phases): persistent moderation/report records, voice/video, accounts.

See `docs/architecture.md`, `docs/security.md`, `docs/api-reference.md`, `docs/socket-events.md`, `docs/matchmaking.md`, and `docs/deployment.md` for details.

## Run locally

Requires a local Redis reachable at `REDIS_URL` (MongoDB is optional in dev):

```bash
brew install redis && redis-server --daemonize yes
```

```bash
npm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
npm run dev
```

- Web: http://localhost:5173
- API health check: http://localhost:4000/api/health

`npm run dev` runs both apps concurrently.

## Tests

```bash
npm run test --workspace=@anonymous-chat/web   # frontend: stores, components, navigation
npm run test --workspace=@anonymous-chat/api   # backend: session crypto/service/routes, socket auth — needs local Redis
```

## Design reference

`design-reference/` holds the three reference HTML mockups (landing, searching, chat) the Phase 2 UI was built from.
