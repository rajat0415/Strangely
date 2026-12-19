# Matchmaking Engine (Phase 4)

Real, Redis-backed matchmaking. No in-memory queues, Maps, or arrays — Redis is the sole source of truth, so matchmaking state survives a server restart and (subject to the limitations below) is shared correctly across multiple API instances.

## Redis key architecture

Defined in `apps/api/src/infrastructure/redis/redis.matchmaking.keys.js`. **Not Redis Cluster safe** — keys are not hash-tagged to share a slot, so this design targets a single-node Redis instance (or a non-clustered managed Redis plan).

| Key | Type | Purpose | TTL |
|---|---|---|---|
| `mm:queue:order` | ZSET | FIFO ordering of waiting sessions, scored by enqueue timestamp | entries pruned when stale (see below) |
| `mm:queue:attrs` | HASH | `sessionId -> JSON { gender, wants, locationScope, country }` for everyone currently in the queue | — |
| `mm:state:{sessionId}` | STRING (JSON) | This session's current matchmaking status: `{ status: 'searching' }` or `{ status: 'matched', roomId, partnerSessionId }` | `MATCHMAKING_ROOM_TTL_SECONDS` (default 3600) |
| `mm:room:{roomId}` | HASH | The two session ids in a matched room | `MATCHMAKING_ROOM_TTL_SECONDS` |
| `mm:session:{sessionId}:room` | STRING | Pointer from a session id to its current room id | `MATCHMAKING_ROOM_TTL_SECONDS` |
| `mm:cooldown:{pairKey}` | STRING `"1"` | Marks a pair as recently matched, to avoid immediately re-matching them | `MATCHMAKING_COOLDOWN_SECONDS` (default 30) |

`pairKey(idA, idB)` (in `matching.rules.js`) lexicographically sorts the two ids before joining them with `:`, so the cooldown key is symmetric regardless of call order.

A waiting queue entry is considered stale (and is pruned on next scan) once its `mm:queue:attrs` hash field no longer exists or its ZSET score is older than `MATCHMAKING_QUEUE_TTL_SECONDS` (default 120) — this bounds how long an abandoned entry (e.g. a tab closed uncleanly before the `disconnect` handler ran) can linger.

## Matching compatibility rules

Pure, independently unit-tested functions in `apps/api/src/modules/matchmaking/matching.rules.js` (`matching.rules.test.js`, 12 tests):

- **Gender identity vs. gender preference are distinct.** `GENDER_IDENTITIES = ['man', 'woman', 'other']` is what a user *is* (self-declared, mandatory — the app never invents one). `GENDER_PREFERENCES = ['everyone', 'men', 'women']` is who a user *wants*. `'other'` is only ever matched by a preference of `'everyone'` — it's never selected by `'men'` or `'women'` filters on either side.
- **Mutual acceptance required.** `isGenderCompatible(a, b)` requires both `a`'s preference to accept `b`'s identity AND `b`'s preference to accept `a`'s identity. Example: a man wanting women + a woman wanting men → compatible. A man wanting women + a woman wanting women → incompatible (the woman doesn't want a man, even though the man wants women).
- **Location.** `isLocationCompatible(a, b)`: `'worldwide'` accepts anyone; `'same_country'` requires both sides' countries to match AND both sides to have selected `'same_country'` is NOT required — one side can be worldwide while the other restricts to same-country, in which case the restricting side's country must equal the other's.
- **No self-matching.** `isSelfMatch(a, b)` excludes a session matching itself (relevant for the defensive case of a duplicate `start()` call appearing in a candidate's own shortlist).
- **`isPreferenceCompatible(a, b)`** combines all of the above into the single check used everywhere.

These rules are deliberately **not** duplicated inside the Lua reservation script — see below.

## Atomic reservation strategy

Two-phase design, split specifically so the gender/location rules stay in one pure, testable JS module instead of being re-implemented in Lua:

1. **Phase 1 — JS, non-atomic, read-only.** `scanQueueCandidates(limit)` does a bounded `ZRANGE` + `HMGET` over the waiting queue (`MATCHMAKING_CANDIDATE_SCAN_LIMIT`, default 50 entries) and returns their attrs. The caller's own `attemptMatch` (`matchmaking.engine.js`) filters this list through `isPreferenceCompatible` and slices it to a shortlist (`MATCHMAKING_SHORTLIST_LIMIT`, default 10). This step can race — two callers might both see the same candidate as available — which is fine because it never writes anything.
2. **Phase 2 — Lua, atomic.** The shortlist of candidate session ids is handed to a single Redis Lua script, `mmReserveOrEnqueue` (`redis.defineCommand`, `matchmaking.repository.js`), which re-verifies and reserves in one atomic round trip:
   - For each shortlisted candidate, in order: is it still present in the queue (attrs hash entry exists + ZSET entry not stale)? Is there an active cooldown for this pair?
   - The **first** candidate that passes all three checks is reserved: both sessions are removed from the queue, a room is created (`generateRoomId()`, a random id — never derived from either session id), both `mm:state:*` keys are set to `matched`, both `mm:session:{id}:room` pointers are set, and the cooldown key for the pair is set.
   - If no shortlisted candidate is still eligible, the caller is enqueued instead (added to `mm:queue:order` and `mm:queue:attrs`) and its own state is set to `searching`.
   - All of this happens inside one Lua script execution, which Redis guarantees runs to completion without interleaving with any other command — this is what prevents two concurrent callers from both reserving the same candidate (verified by a 20-concurrent-contenders-for-1-candidate test and a 30-sessions-all-targeting-each-other test, both passing with exactly the expected single-match-per-pair outcome).
   - A corresponding `mmReleaseSession` script handles cleanup: given a session id, it looks up its state, and if `searching`, removes it from the queue; if `matched`, deletes the room and sets a cooldown for the pair, returning the partner's session id (or `null`/`false` if there was nothing to release) so the caller can notify the partner.

`cjson.encode`/`cjson.decode` are used inside both scripts to safely serialize/deserialize the JSON state values.

## Room lifecycle

- A room is created only inside `mmReserveOrEnqueue`, never anywhere else.
- A room ends via `releaseSession` — called on explicit `matchmaking:cancel` or on `handleSessionGone` (ordinary socket disconnect once it was the session's last open tab, or session revocation).
- Ending a room always sets a cooldown for that pair, whether it ended via cancel or disconnect — this applies uniformly rather than only to "clean" disconnects.
- Rooms and state keys carry a TTL (`MATCHMAKING_ROOM_TTL_SECONDS`) as a backstop against orphaned Redis keys if cleanup is ever missed, but normal flows always clean up explicitly rather than relying on expiry.

## Socket event payloads and failure/cleanup behavior

See `docs/socket-events.md` for the full client/server event contracts. Summary of failure handling:

- Invalid `matchmaking:start` payloads (bad gender/preference/location) are rejected via the ack with `{ ok: false, error: 'INVALID_PAYLOAD' }` and never reach Redis.
- Unexpected server errors during `start` are reported both via the ack (`SERVER_ERROR`) and a `matchmaking:error` event, so the frontend can recover even if it only listens to one of the two.
- A multi-tab session (same anonymous session, multiple browser tabs) is only treated as "gone" once every socket for `session:{id}` has disconnected — checked via `io.in(room).fetchSockets()` inside the `disconnect` handler, after Socket.IO has already removed the departing socket from the room.
- `matchmaking:state` is a read-only query (`getCurrentState()` in `matchmaking.service.js`) that lets a reconnecting client (e.g. after a page refresh) recover its own `idle`/`searching`/`matched` state without creating, enqueueing, or mutating anything — just the same `getState()` read the chat module already reuses (see "Reuse by the chat module" below). See `docs/architecture.md`'s "Frontend bootstrap and refresh recovery" for how the frontend uses it.
- Cross-instance delivery of these events (if running more than one API process) is handled by the Socket.IO Redis adapter (`apps/api/src/config/socketAdapter.js`) — this solves socket *delivery* across instances only. Matchmaking *correctness* under multiple instances is already guaranteed independently by the Lua scripts, since Redis itself (not any one instance's memory) is the single shared source of truth.

## Reuse by the chat module (Phase 5)

Chat (`apps/api/src/modules/chat/`) does not introduce its own room/membership keys. `getActiveRoomForSession(sessionId)` reads the exact same `mm:state:{sessionId}` record described above (via `matchmaking.repository.getState`) to answer "is this session currently in an active room, and with whom" — the same record that already transitions atomically on match/release. This means:

- There is nothing room-id-shaped in any chat socket payload for a client to forge — `chat:send` and the typing events carry no room or recipient field at all. The server always derives the recipient from this lookup, keyed only by the authenticated session id.
- Ending a room (via `matchmaking:cancel` or disconnect cleanup) automatically ends the ability to send chat messages in the same instant, with no separate chat-side cleanup required — and, since that same `RELEASE_SESSION_SCRIPT` Lua script also deletes `chat:history:{roomId}` (see below), message history disappears at exactly the same moment, not via a separate chat-side cleanup path.
- Chat adds exactly three of its own Redis keys: a per-session sliding-window rate-limit counter (`chat:ratelimit:{sessionId}`), a per-(session, clientMessageId) dedup marker (`chat:dedup:{sessionId}:{clientMessageId}`) used to make retried sends safe, and `chat:history:{roomId}` — a LIST of `JSON { id, senderSessionId, text, timestamp }`, oldest first, capped at `CHAT_HISTORY_MAX_MESSAGES` (default 500, oldest trimmed first) and TTL'd at `CHAT_HISTORY_TTL_SECONDS` (default 3600) as a safety net. A message is appended to this list only on its first delivery (a retried `clientMessageId` is never stored twice) and *before* the sender's ack/the partner's delivery, so a refresh racing a just-sent message can never see it delivered but missing from history. `chat:history:{roomId}` is deleted the instant the room ends (same Lua script as above) **and** read only via `getActiveRoomForSession(sessionId)` — so, just like `chat:send`, there is no room id in the `chat:history` payload for a client to forge; a session with no active room gets an empty history, never another room's. See `docs/socket-events.md` for the message contract and `docs/security.md` for the full authorization write-up.

## Known limitations

- **Not Redis Cluster compatible** — see the key architecture note above. Fine for a single Redis node or a non-clustered managed plan; would need key hash-tagging to run on Cluster.
- **`partnerCountry` can be `null` in one rare edge case**: if a session calls `matchmaking:start` again immediately after already being matched (a duplicate/retry call), the engine's fresh candidate scan won't include its current partner (who is no longer in the queue), so it can't recover the partner's country for that particular response. The actual match/room state is unaffected — only this cosmetic detail of the return value.
- **CSRF protection for the HTTP session routes remains the Phase 3 header-based mitigation** (`X-Requested-With`), not a full token scheme — matchmaking itself is socket-only and inherits the Phase 3 socket auth, which is not subject to CSRF in the same way HTTP forms are.
