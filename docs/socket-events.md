# Socket.IO Events

Covers what's implemented through Phase 4: connection authentication, presence, and the real Redis-backed matchmaking engine. Chat messaging (`chat:*`) is Phase 5 and still only reserved names.

## Connection (authentication)

Every connection runs through `io.use(socketAuthMiddleware())` (`apps/api/src/sockets/auth.js`) before `connection` fires:

1. Client connects with `withCredentials: true` so the session cookie is sent in the handshake.
2. Server parses the cookie from `socket.handshake.headers.cookie`, validates it against Redis (same logic as HTTP's `attachSession`).
3. **Valid** → `socket.data.session = { sessionId, createdAt, expiresAt }`, socket joins room `session:{sessionId}`, connection proceeds.
4. **Invalid/missing/expired** → server emits `connect_error` with `Error('UNAUTHORIZED')`; the socket never connects.

Revoking the session (`POST /api/session/end`) force-disconnects everything in that session's room, including an active matchmaking search or room (see `matchmaking:partner-disconnected` below).

Every matchmaking handler reads `sessionId` from `socket.data.session` — **never** from the event payload — so a client can't act on another session's behalf.

## Server → client

### `presence:count`

Broadcast to all connected (authenticated) sockets whenever the number of concurrently connected sockets changes.

```js
socket.on('presence:count', (count) => { /* number */ })
```

Not a count of active conversations or matchmaking searches — just currently-open, authenticated socket connections. Implemented in `apps/api/src/sockets/presence.js`; consumed in the frontend via `apps/web/src/hooks/usePresenceCount.js`.

### `matchmaking:searching`

Sent to the caller's own session room after a `matchmaking:start` call when no compatible candidate was reserved and the session was enqueued instead. No payload.

### `matchmaking:matched`

Sent to **both** sides' session rooms the instant a match is reserved — including the side that called `matchmaking:start` itself (the ack for that call also resolves, but this event is the single source of truth both UIs react to).

```js
socket.on('matchmaking:matched', ({ roomId, partner }) => {
  // roomId: string
  // partner: { country: string | null } — the OTHER side's attrs only;
  // never includes a session id, secret, IP, or precise location.
})
```

### `matchmaking:cancelled`

Sent to the caller's own session room in response to `matchmaking:cancel`, whether they were searching or in an active room. No payload.

### `matchmaking:partner-disconnected`

Sent to a session's room when its current match ends for a reason outside its own control: the partner called `cancel`, the partner's socket disconnected (and it was their last tab), the partner's session was revoked, or the partner blocked them. No payload — the frontend treats this identically to an ordinary disconnect.

### `matchmaking:error`

Sent to the caller's own session room when `matchmaking:start` throws an unexpected server error (payload validation failures are reported via the ack instead, not this event).

```js
socket.on('matchmaking:error', ({ error }) => { /* error: 'SERVER_ERROR' */ })
```

## Client → server

### `matchmaking:start`

```js
socket.emit('matchmaking:start', {
  gender: 'man' | 'woman' | 'other',       // self-declared, required
  wants: 'everyone' | 'men' | 'women',     // who this session wants to match with
  locationScope: 'worldwide' | 'same_country',
  country: 'US',                           // ISO code, must be in the shared COUNTRIES allowlist
}, (ack) => {
  // ack: { ok: true, status: 'matched', roomId } | { ok: true, status: 'searching' }
  //     | { ok: false, error: 'INVALID_PAYLOAD' | 'SERVER_ERROR' }
})
```

Idempotent: calling it again while already searching or matched is a safe no-op from the server's perspective (it re-validates and re-attempts), but the frontend guards against firing it twice concurrently.

Every field is re-validated server-side against the shared enums/allowlist (`matchmaking.validation.js`) — the payload is never trusted just because it came from an authenticated socket.

### `matchmaking:cancel`

```js
socket.emit('matchmaking:cancel', {}, (ack) => {
  // ack: { ok: true, status: 'cancelled' } | { ok: false, error: 'SERVER_ERROR' }
})
```

Dual-purpose: ends an in-progress search OR leaves an active matched room. Idempotent — safe to call with no active state.

### `moderation:block`

```js
socket.emit('moderation:block', {}, (ack) => {
  // ack: { ok: true, status: 'blocked' | 'no_active_room' } | { ok: false, error: 'SERVER_ERROR' }
})
```

Ends the current room (same as `cancel`) and additionally records the pairing in the blocker's Redis block-set so the two sessions are excluded from matching each other again for as long as that session's block-set entry exists (see `docs/matchmaking.md`). Does nothing if the caller has no active matched room.

## Planned (not yet implemented)

Reserved names for Phase 5 (real-time chat messaging):

**Client → server**: `chat:send`, `chat:next`, `chat:disconnect`, `moderation:report`.

**Server → client**: `chat:message`, `chat:partner-disconnected`, `chat:ended`, `moderation:report-result`.

Names are defined in `packages/shared/src/constants/index.js` (`SOCKET_EVENTS`) so both apps reference the same strings.
