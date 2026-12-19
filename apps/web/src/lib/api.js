export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

export async function fetchHealth() {
  const res = await fetch(`${API_BASE_URL}/api/health`)
  if (!res.ok) throw new Error('Health check failed')
  return res.json()
}
