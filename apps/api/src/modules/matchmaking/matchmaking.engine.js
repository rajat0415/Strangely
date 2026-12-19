import { config } from '../../config/index.js'
import { isPreferenceCompatible } from './matching.rules.js'
import { reserveOrEnqueue, scanQueueCandidates } from './matchmaking.repository.js'

/**
 * Coordinates one matchmaking attempt: reads a bounded window of the
 * waiting queue, filters it down with the pure preference rules, and hands
 * the resulting shortlist to the atomic repository call, which does the
 * race-sensitive part (final eligibility re-check + reservation).
 */
export async function attemptMatch(selfAttrs) {
  const candidates = await scanQueueCandidates(config.matchmakingCandidateScanLimit)

  const shortlist = candidates
    .filter((candidate) => isPreferenceCompatible(selfAttrs, candidate))
    .slice(0, config.matchmakingShortlistLimit)
    .map((candidate) => candidate.sessionId)

  const result = await reserveOrEnqueue(
    selfAttrs.sessionId,
    {
      gender: selfAttrs.gender,
      wants: selfAttrs.wants,
      locationScope: selfAttrs.locationScope,
      country: selfAttrs.country,
      joinedAt: Date.now(),
    },
    shortlist
  )

  if (result.status === 'matched') {
    // The Lua script only returns the partner's id — it was already removed
    // from the queue attrs hash as part of the reservation, so we recover
    // its public-safe attributes from the pre-fetched candidate list rather
    // than re-reading Redis.
    const partner = candidates.find((c) => c.sessionId === result.partnerSessionId)
    return { ...result, partnerCountry: partner?.country ?? null }
  }

  return result
}
