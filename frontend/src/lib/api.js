// Fetch wrapper: same-origin session auth + Django CSRF header on writes.
function csrf() {
  const m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

export class ApiError extends Error {
  constructor(status, data) {
    const first = data && data.errors ? Object.values(data.errors)[0] : null
    super((data && data.detail) || first || `Request failed (${status})`)
    this.status = status
    this.data = data
  }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  if (method !== 'GET' && !csrf()) await fetch('/api/auth/csrf', { credentials: 'same-origin' })
  const opts = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } }
  if (method !== 'GET') opts.headers['X-CSRFToken'] = csrf()
  if (form) opts.body = form
  else if (body !== undefined) { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json' }
  let res
  try { res = await fetch(path, opts) } catch { throw new ApiError(0, { detail: 'Cannot reach the CurriculumLens server. Check that the backend is running.' }) }
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('json') ? await res.json() : null
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

export const qs = (o) => {
  const p = new URLSearchParams()
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== null && v !== '' && p.set(k, v))
  const s = p.toString()
  return s ? `?${s}` : ''
}
