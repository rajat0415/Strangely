# Strangely — Anonymous Random Chat

Anonymous, no-signup, random text chat. npm-workspaces monorepo: `apps/web` (React/Vite/Tailwind), `apps/api` (Express/Socket.IO), `packages/shared`.

## Status: Phase 4 complete (real Redis matchmaking)

What's working:
- **Phase 1** — monorepo foundation, health endpoint, frontend/backend wired together.
- **Phase 2** — full frontend UI (landing, searching, chat, disconnected, report modal, terms/privacy) with isolated mock matchmaking/chat/moderation services. See `apps/web/src/features/*/services/*.mock.js`.
- **Phase 3** — real anonymous sessions: `POST /api/session/init`, `GET /api/session/me`, `POST /api/session/end`, backed by Redis (HttpOnly/SameSite cookie, HMAC-hashed secret, TTL + renewal). Socket.IO connections now require a valid session to connect at all. MongoDB is connected but only used as infrastructure for Phase 6; it's optional in development. Frontend initializes a real session on load (`SessionGate`) before rendering the app, with loading/error states.
- **Phase 4** — real Redis-backed matchmaking: mutual gender/location preference matching, atomic reservation via Redis Lua scripts (no double-booking under concurrency), recently-matched cooldown, block-aware exclusion, and a Socket.IO Redis adapter for cross-instance event delivery. Frontend's `/searching` screen now drives real matchmaking (`matchmaking.socket.js`) and a new `/matched` screen shows the live match while real-time chat remains Phase 5. The Phase 2 mock chat UI (`/chat`) still exists and is still tested, but is no longer reached from a real match. See `docs/matchmaking.md`.
- A live "online" count on the landing/searching screens, pushed from the server over `presence:count` whenever an authenticated socket connects/disconnects.

Not yet implemented (later phases): real-time chat messaging, moderation/report persistence.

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
