# Socket.IO Events

Covers what's implemented through Phase 5: connection authentication, presence, the real Redis-backed matchmaking engine, and real-time ephemeral chat messaging.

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
socket.on('matchmaking:matched', ({ roomId, createdAt, partner }) => {
  // roomId: string
  // createdAt: number (ms epoch) — the room's server-assigned creation time,
  // identical for both sides; lets the UI show a "session active" duration
  // that survives a refresh (vs. a client-side timer that would reset to 0).
  // partner: { country: string | null } — the OTHER side's attrs only;
  // never includes a session id, secret, IP, or precise location.
})
```

### `matchmaking:cancelled`

Sent to the caller's own session room in response to `matchmaking:cancel`, whether they were searching or in an active room. No payload.

### `matchmaking:partner-disconnected`

Sent to a session's room when its current match ends for a reason outside its own control: the partner called `cancel`, the partner's socket disconnected (and it was their last tab), or the partner's session was revoked. No payload — the frontend treats this identically to an ordinary disconnect.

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
}, (ack) => {
  // ack: { ok: true, status: 'matched', roomId } | { ok: true, status: 'searching' }
  //     | { ok: false, error: 'INVALID_PAYLOAD' | 'SERVER_ERROR' }
})
```

Idempotent: calling it again while already searching or matched is a safe no-op from the server's perspective (it re-validates and re-attempts), but the frontend guards against firing it twice concurrently — see `matchmaking:state` below for the preferred way to check for an already-active state instead of relying on this idempotency.

Every field is re-validated server-side against the shared enums/allowlist (`matchmaking.validation.js`) — the payload is never trusted just because it came from an authenticated socket. `country` is deliberately not one of these fields: it's resolved server-side from the session's IP at session-creation time (see `docs/security.md`'s "IP-based country detection") and attached from `socket.data.session.country`, never read from this payload.

### `matchmaking:cancel`

```js
socket.emit('matchmaking:cancel', {}, (ack) => {
  // ack: { ok: true, status: 'cancelled' } | { ok: false, error: 'SERVER_ERROR' }
})
```

Dual-purpose: ends an in-progress search OR leaves an active matched room. Idempotent — safe to call with no active state.

### `matchmaking:state`

```js
socket.emit('matchmaking:state', {}, (ack) => {
  // ack: { ok: true, status: 'idle' }
  //     | { ok: true, status: 'searching' }
  //     | { ok: true, status: 'matched', roomId, createdAt, partner: { country } }
  //     | { ok: false, error: 'SERVER_ERROR' }
})
```

Read-only recovery query — added so a client reconnecting after a page refresh can restore the Searching/Chat screen instead of assuming it's idle (see `docs/architecture.md`'s refresh-recovery note). Never creates, enqueues, or mutates anything; it's a plain read of the caller's own `mm:state:{sessionId}` key. Takes no meaningful payload — any fields sent (e.g. a forged `sessionId`/`roomId`) are ignored, since the session is always derived from the authenticated socket, exactly like every other matchmaking event.

## Chat (Phase 5)

Real-time, ephemeral text messaging between two matched sessions. Implemented in `apps/api/src/modules/chat/`. See `docs/matchmaking.md` for how room authorization works and `docs/security.md` for the full threat-model write-up.

**Design note — no `chat:ended` / `chat:partner-disconnected` events.** Ending a chat (self-initiated "End chat"/"Next", the partner leaving, or a disconnect) is *entirely* a room-lifecycle event, and Phase 4's `matchmaking:cancelled` / `matchmaking:partner-disconnected` already cover that lifecycle completely (same atomic `releaseSession` call, same notification). Adding parallel `chat:*` events would just be a second name for the same signal with no new information, so the frontend's chat screen listens to the existing matchmaking events to know when to stop accepting input — chat itself only adds message delivery and typing indicators on top.

### Client → server

#### `chat:send`

```js
socket.emit('chat:send', {
  text: 'hello there',       // 1–2000 chars after trimming; rejected (not truncated) if over
  clientMessageId: 'uuid',   // client-generated, used for the ack and duplicate-retry safety
}, (ack) => {
  // ack: { ok: true, timestamp, duplicate: boolean }
  //     | { ok: false, error: 'INVALID_PAYLOAD' | 'EMPTY_MESSAGE' | 'MESSAGE_TOO_LONG'
  //                          | 'NO_ACTIVE_ROOM' | 'RATE_LIMITED' | 'SERVER_ERROR' }
})
```

The server resolves sender, recipient, room, and timestamp entirely itself — `text` and `clientMessageId` are the only payload fields accepted; any other field (e.g. a forged `roomId` or `recipientId`) makes the whole payload `INVALID_PAYLOAD`. Retrying the same `clientMessageId` after a successful send returns `{ ok: true, duplicate: true }` without re-delivering the message to the partner, so a client that doesn't know whether its first attempt landed can safely retry.

#### `chat:history`

```js
socket.emit('chat:history', {}, (ack) => {
  // ack: { ok: true, messages: [{ id, text, timestamp, kind: 'incoming' | 'outgoing' }] }
  //     | { ok: false, error: 'SERVER_ERROR' }
})
```

Read-only recovery query, for the same reason as `matchmaking:state` (see above) — lets a client reconnecting after a page refresh restore the conversation instead of starting from an empty chat screen. Takes no meaningful payload; room membership is always derived from the caller's own matchmaking state (`getActiveRoomForSession`), never a client-supplied room id, so a session with no active room simply gets `messages: []` (this is also what a third, unrelated session gets if it tries). `kind` is computed per-requester from the stored `senderSessionId` so each side of the room sees its own messages as `outgoing` and the other's as `incoming`. Backed by a short-lived Redis list (`chat:history:{roomId}`, see `docs/matchmaking.md`) that is deleted the moment the room ends, so it never outlives the conversation.

#### `chat:typing` / `chat:typing-stop`

```js
socket.emit('chat:typing')       // no payload, no ack
socket.emit('chat:typing-stop')  // no payload, no ack
```

Fire-and-forget. Silently ignored if the caller has no active room (e.g. a stray event right as the room ends).

### Server → client

#### `chat:message`

Delivered only to the **other** participant in the room — never echoed back to the sender (the sender already has its own ack).

```js
socket.on('chat:message', ({ id, text, timestamp }) => { /* id === the sender's clientMessageId */ })
```

#### `chat:partner-typing` / `chat:partner-typing-stop`

```js
socket.on('chat:partner-typing', () => { /* no payload */ })
socket.on('chat:partner-typing-stop', () => { /* no payload */ })
```

#### `chat:error`

Mirrors the `matchmaking:error` pattern: sent alongside a failed `chat:send` ack, for a client that isn't listening for the ack specifically (or wants a single place to show a toast).

```js
socket.on('chat:error', ({ error }) => { /* same codes as the chat:send ack */ })
```

Names are defined in `packages/shared/src/constants/index.js` (`SOCKET_EVENTS`) so both apps reference the same strings.
