// Helpers compartidos para las funciones serverless de Google Calendar.
// Sin dependencias: usa fetch global (Node 18+ en Vercel).

export const APP_URL = (process.env.APP_URL || '').replace(/\/$/, '')
export const REDIRECT_URI = `${APP_URL}/api/gcal/callback`
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || ''
export const SCOPE = 'https://www.googleapis.com/auth/calendar.events'

const SUPA_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(
  /\/$/,
  ''
)
// Service key (sb_secret_...) — solo servidor, bypassea RLS de gcal_tokens.
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY || ''

export function json(res, code, obj) {
  res.statusCode = code
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(obj))
}

async function supa(path, opts = {}) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: SUPA_KEY,
      authorization: `Bearer ${SUPA_KEY}`,
      'content-type': 'application/json',
      ...(opts.headers || {}),
    },
  })
  return r
}

export async function saveRefreshToken(token) {
  await supa('gcal_tokens', {
    method: 'POST',
    headers: { prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ id: 1, refresh_token: token, updated_at: new Date().toISOString() }),
  })
}

export async function getRefreshToken() {
  const r = await supa('gcal_tokens?id=eq.1&select=refresh_token')
  if (!r.ok) return null
  const rows = await r.json()
  return rows?.[0]?.refresh_token || null
}

export async function clearToken() {
  await supa('gcal_tokens?id=eq.1', { method: 'DELETE' })
}

// Guarda el último review del asistente (tabla gcal_review, merge id=1).
export async function saveReview(payload) {
  try {
    await supa('gcal_review', {
      method: 'POST',
      headers: { prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        id: 1,
        data: payload,
        generated_at: new Date().toISOString(),
      }),
    })
  } catch {
    /* tabla opcional */
  }
}

// Cambia el refresh_token por un access_token fresco.
export async function getAccessToken() {
  const rt = await getRefreshToken()
  if (!rt) return null
  const body = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    client_secret: GOOGLE_CLIENT_SECRET,
    refresh_token: rt,
    grant_type: 'refresh_token',
  })
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!r.ok) return null
  const j = await r.json()
  return j.access_token || null
}

// Llamada a Google Calendar API con el access token.
export async function gcal(accessToken, path, opts = {}) {
  return fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...opts,
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json',
      ...(opts.headers || {}),
    },
  })
}
