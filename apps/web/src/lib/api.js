// Unset (e.g. an unconfigured deploy) defaults to '' — same-origin, proxied
// via vercel.json rewrites in production — rather than localhost, so a
// deploy without this var set doesn't silently call a local dev server.
// Local dev's .env pins VITE_API_URL explicitly, so it's unaffected.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? ''

export async function fetchHealth() {
  const res = await fetch(`${API_BASE_URL}/api/health`)
  if (!res.ok) throw new Error('Health check failed')
  return res.json()
}
