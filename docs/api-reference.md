# API Reference

Base URL: `http://localhost:4000` in development. All session endpoints require `credentials: 'include'` from the frontend so the session cookie is sent/received.

## GET /api/health

Public, no session required.

```json
{ "status": "ok", "uptime": 12.34, "timestamp": "2026-12-19T15:00:00.000Z" }
```

## POST /api/session/init

Creates a new anonymous session, or restores/renews an existing valid one. Rate-limited per IP.

**Headers required**: `X-Requested-With: strangely` (CSRF mitigation, see `docs/security.md`).

**New session** → `201 Created`, sets the session cookie:
```json
{ "status": "created", "sessionRef": "ef92d045...", "createdAt": 1766...000, "expiresAt": 1766...800 }
```

**Existing valid session** → `200 OK`:
```json
{ "status": "restored", "sessionRef": "ef92d045...", "createdAt": 1766...000, "expiresAt": 1766...900 }
```

**Errors**: `403` missing CSRF header · `429` rate limit exceeded.

The response never includes the cookie's secret — only the non-secret `sessionId` (as `sessionRef`).

## GET /api/session/me

Validates the current session cookie.

**Valid session** → `200 OK`:
```json
{ "status": "active", "sessionRef": "ef92d045...", "createdAt": 1766...000, "expiresAt": 1766...800 }
```

**No/invalid/expired session** → `401 Unauthorized`:
```json
{ "error": "No active session" }
```

## POST /api/session/end

Revokes the current session: deletes it from Redis, clears the cookie, and disconnects any live sockets authenticated with it.

**Headers required**: `X-Requested-With: strangely`.

**Success** → `200 OK`:
```json
{ "status": "ended" }
```

**Errors**: `401` no active session · `403` missing CSRF header.

## Socket.IO connection

The client connects with `withCredentials: true`; the server's `io.use(socketAuthMiddleware())` validates the same session cookie from the handshake before allowing `connection` to fire. An invalid/missing session emits `connect_error` with message `UNAUTHORIZED` and the socket never connects.

As of Phase 4, real matchmaking (`matchmaking:start`/`matchmaking:cancel` and their server-pushed events) is implemented over this same authenticated socket — there is no separate HTTP endpoint for it. As of Phase 5, real-time chat messaging (`chat:send`/`chat:history`/`chat:typing`/`chat:typing-stop` and their server-pushed events) is implemented the same way, over the same connection. See `docs/socket-events.md` for the full event contracts and `docs/matchmaking.md` for the underlying engine design. There is no HTTP endpoint for chat messages, and none is planned — messages are ephemeral (temporarily recoverable via `chat:history` for the life of the room, never permanently) and exist only as Socket.IO events plus a short-lived Redis list (see `docs/security.md`'s retention policy).
