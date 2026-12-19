/**
 * CORS allowlists do not stop CSRF — a form POST from another site still
 * carries the browser's cookies regardless of CORS. As defense in depth
 * alongside SameSite cookies, state-changing routes require this custom
 * header, which a cross-site <form> submission cannot set and a cross-site
 * fetch() cannot add without triggering a CORS preflight our origin
 * allowlist then rejects.
 */
export function requireCustomHeader(req, res, next) {
  if (req.get('X-Requested-With') !== 'strangely') {
    return res.status(403).json({ error: 'Request rejected' })
  }
  next()
}
