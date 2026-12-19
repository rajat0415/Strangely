/** Converts a 2-letter ISO country code into its flag emoji via Unicode
 * regional indicator symbols — works for any code in the shared COUNTRIES
 * list without needing a manually maintained flag map. */
export function countryCodeToFlag(code) {
  if (typeof code !== 'string' || code.length !== 2) return ''
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)))
}
