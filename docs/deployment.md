# Deployment

## Targets

- Frontend (`apps/web`) → Vercel.
- Backend (`apps/api`) → Render.
- Redis → Redis Cloud.
- MongoDB → MongoDB Atlas.

Assumed production domains:

- Frontend: `https://yourdomain.com`
- Backend: `https://api.yourdomain.com`

These are different origins that share a parent domain — the cookie configuration below depends on that.

## Redis Cloud setup

1. Create a free/paid database on [Redis Cloud](https://redis.io/cloud/).
2. Copy its connection string (includes a password): `redis://default:<password>@<host>:<port>`.
3. Set that as `REDIS_URL` in Render's environment variables. Never commit it.
4. No other setup needed — this app only uses plain `SET`/`GET`/`EXPIRE`/`DEL` on `session:{sessionId}` keys, no cluster-mode-specific features.

## MongoDB Atlas setup

1. Create a free (M0) or paid cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and copy the connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/strangely`.
3. Add Render's outbound IPs (or `0.0.0.0/0` for simplicity, tightened later) to Atlas's Network Access list.
4. Set `MONGODB_URI` in Render's environment variables, and set `MONGO_OPTIONAL=false` in production — don't silently run without it once moderation (Phase 6) depends on it.

## Cookie & CORS configuration for cross-subdomain cookies

Because the frontend and backend are different origins under the same parent domain, the session cookie must be scoped to the shared parent so the backend subdomain can read a cookie set while the browser is on the frontend subdomain:

```
SESSION_COOKIE_DOMAIN=.yourdomain.com
SESSION_COOKIE_SECURE=true
SESSION_COOKIE_SAME_SITE=lax
FRONTEND_ORIGIN=https://yourdomain.com
CORS_ORIGINS=https://yourdomain.com
```

Notes:

- The leading `.` on `SESSION_COOKIE_DOMAIN` is what makes the cookie valid across `yourdomain.com` and `api.yourdomain.com`.
- `SameSite=Lax` works here because this is a top-level navigation + same-site (same registrable domain) subdomain setup, not a true cross-site one. If the frontend and backend ever end up on genuinely unrelated domains, you'd need `SameSite=None; Secure` instead, plus revisit the CSRF guard in `docs/security.md`.
- `credentials: 'include'` (frontend fetch calls) and `cors({ credentials: true, origin: config.corsOrigins })` (backend) must both be set for the cookie to flow at all — already done in this codebase.
- `validateConfig()` (`apps/api/src/config/index.js`) refuses to start in `NODE_ENV=production` unless `SESSION_COOKIE_DOMAIN`, `SESSION_COOKIE_SECURE=true`, `FRONTEND_ORIGIN`, `REDIS_URL`, `MONGODB_URI`, and a non-default `SESSION_SECRET_PEPPER` are all set — this is intentional, to fail loudly instead of deploying with insecure defaults.

## Render (backend)

- Root directory: repository root.
- Build command: `npm ci`
- Start command: `npm run start --workspace=@anonymous-chat/api`
- Health check path: `/api/health`
- The server reads its port from `process.env.PORT` (Render sets this automatically).
- Set all variables from `apps/api/.env.example` in Render's dashboard, with the production values described above.
- **WebSockets on Render's free tier**: the free tier spins down on inactivity and does not reliably hold persistent connections — expect dropped Socket.IO connections after idle periods and cold-start delays on reconnect. For a production chat product, use at minimum a paid "Starter" instance (always-on, no spin-down) or an equivalent always-on plan; don't ship real-time chat on the free tier.

## Vercel (frontend)

This is an npm workspaces monorepo with two independent deployables (`apps/web` to Vercel, `apps/api` to Render) — set the Vercel project's **Root Directory to `apps/web`**, not the repo root, when importing. With that set, Vercel auto-detects the Vite framework and its build/install/output defaults correctly on its own:

- Root directory: `apps/web`
- Build command: auto-detected (`vite build` via the `build` script in `apps/web/package.json`) — leave unoverridden.
- Output directory: auto-detected (`dist`, relative to `apps/web`) — leave unoverridden.
- Install command: auto-detected (`npm ci`) — leave unoverridden.
- `apps/web/vercel.json` (not a repo-root `vercel.json`) configures the SPA fallback rewrite, since Vercel reads `vercel.json` relative to the project's Root Directory.
- Set `VITE_API_URL=https://api.yourdomain.com` in Vercel's environment variables.

Don't create a second Vercel project for `apps/api` — the Express backend needs a persistent Socket.IO connection and belongs on Render (see above), not on Vercel.

## Local development

```bash
cp apps/web/.env.example apps/web/.env
cp apps/api/.env.example apps/api/.env
npm install
npm run dev
```

Requires a local Redis (`brew install redis && redis-server --daemonize yes`, or any Redis reachable at `REDIS_URL`). MongoDB is optional locally (`MONGO_OPTIONAL=true`, leave `MONGODB_URI` blank) — the server logs a clear warning and keeps running without it.
