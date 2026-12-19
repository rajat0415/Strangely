import { API_BASE_URL } from '../../lib/api.js'

/** Sent on state-changing session requests as basic CSRF defense-in-depth
 * (see apps/api/src/middleware/csrfGuard.js) — never a secret by itself. */
const CSRF_HEADER = { 'X-Requested-With': 'strangely' }

export async function initSession() {
  const res = await fetch(`${API_BASE_URL}/api/session/init`, {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADER,
  })
  if (!res.ok) {
    throw new Error(`Session init failed (${res.status})`)
  }
  return res.json()
}

export async function fetchCurrentSession() {
  const res = await fetch(`${API_BASE_URL}/api/session/me`, { credentials: 'include' })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(`Session check failed (${res.status})`)
  return res.json()
}

export async function endSession() {
  const res = await fetch(`${API_BASE_URL}/api/session/end`, {
    method: 'POST',
    credentials: 'include',
    headers: CSRF_HEADER,
  })
  if (!res.ok && res.status !== 401) {
    throw new Error(`Session end failed (${res.status})`)
  }
}
