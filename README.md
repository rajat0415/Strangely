# Onda — Anonymous Random Chat

Anonymous, no-signup, random text chat. npm-workspaces monorepo: `apps/web` (React/Vite/Tailwind), `apps/api` (Express/Socket.IO), `packages/shared`.

## Phase 1 status: foundation

What's working:
- Monorepo wired with npm workspaces.
- `apps/api`: Express app with Helmet, CORS, cookie parsing, and `GET /api/health`. Socket.IO server attached (no handlers yet).
- `apps/web`: Vite + React + Tailwind, configured with the Onda design tokens (from `design-reference/*.html`). Landing screen pings the API health endpoint to confirm connectivity.
- `packages/shared`: socket event name constants, shared across web/api.

Not yet implemented (later phases): sessions, matchmaking, real-time chat, moderation, MongoDB/Redis wiring, tests, deployment.

## Run locally

```bash
npm install
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
npm run dev
```

- Web: http://localhost:5173
- API health check: http://localhost:4000/api/health

`npm run dev` runs both apps concurrently. MongoDB/Redis are not required yet — Phase 1 doesn't connect to either.

## Design reference

`design-reference/` holds the three reference HTML mockups (landing, searching, chat) the UI is being built from in Phase 2.
