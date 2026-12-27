// '' (same-origin, proxied via vercel.json rewrites in production) is a
// deliberate, valid value here — only a genuinely *unset* var falls back
// to the local API, so `||` (which treats '' as falsy) can't be used.
const rawApiUrl = import.meta.env.VITE_API_URL
export const API_BASE_URL = rawApiUrl === undefined ? 'http://localhost:4000' : rawApiUrl

export async function fetchHealth() {
  const res = await fetch(`${API_BASE_URL}/api/health`)
  if (!res.ok) throw new Error('Health check failed')
  return res.json()
}
