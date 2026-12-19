import geoip from 'geoip-lite'

// geoip-lite returns real ISO 3166-1 alpha-2 codes for the whole world.
// `@anonymous-chat/shared`'s COUNTRY_CODES is a small curated demo subset
// used only for the frontend's manual "same country" dropdown — it must
// NOT be used to filter real geolocation results, or most of the world
// (including India) would incorrectly resolve to null.
const ISO_3166_ALPHA_2 = /^[A-Z]{2}$/

/**
 * Resolves an ISO 3166-1 alpha-2 country code from an IP using geoip-lite's
 * bundled offline database — no outbound network call, no third-party API,
 * no API key, and the IP never leaves this process. Returns null (never a
 * hardcoded fallback like 'US') whenever the IP is missing or not found in
 * the database.
 */
export function resolveCountryFromIp(ip) {
  if (!ip) return null

  try {
    const code = geoip.lookup(ip)?.country
    return code && ISO_3166_ALPHA_2.test(code) ? code : null
  } catch {
    return null
  }
}
