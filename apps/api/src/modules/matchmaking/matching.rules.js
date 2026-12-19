/**
 * Pure compatibility rules — no I/O, no Redis, no session lookups. Every
 * function here takes plain data and returns a plain boolean so it can be
 * unit-tested exhaustively and reused identically wherever a compatibility
 * decision is needed (the shortlist filter in matchmaking.engine.js).
 *
 * A "user" shape here is: { sessionId, gender, wants, locationScope, country }
 * where `gender` is the self-declared identity (GENDER_IDENTITIES) and
 * `wants` is the gender preference (GENDER_PREFERENCES).
 */

function genderAccepted(preference, otherGender) {
  if (preference === 'everyone') return true
  if (preference === 'men') return otherGender === 'man'
  if (preference === 'women') return otherGender === 'woman'
  return false
}

export function isGenderCompatible(a, b) {
  return genderAccepted(a.wants, b.gender) && genderAccepted(b.wants, a.gender)
}

export function isLocationCompatible(a, b) {
  if (a.locationScope === 'worldwide' && b.locationScope === 'worldwide') return true
  // country is now server-resolved and can be null (geolocation failed/
  // unknown) — two unknowns are never "the same country."
  if (!a.country || !b.country) return false
  return a.country === b.country
}

export function isSelfMatch(a, b) {
  return a.sessionId === b.sessionId
}

/** Preference compatibility only — does not know about blocks or cooldowns,
 * which depend on relational state the engine reads from Redis. */
export function isPreferenceCompatible(a, b) {
  if (isSelfMatch(a, b)) return false
  return isGenderCompatible(a, b) && isLocationCompatible(a, b)
}

/** Deterministic, order-independent key for a pair of session ids — used
 * identically here and in the Lua reservation script (matchmaking.repository.js)
 * for block/cooldown lookups, so both sides must stay in sync if this changes. */
export function pairKey(idA, idB) {
  return idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`
}
