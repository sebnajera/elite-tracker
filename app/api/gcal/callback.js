import {
  APP_URL,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  REDIRECT_URI,
  saveRefreshToken,
} from '../_util.js'

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x')
  const code = url.searchParams.get('code')
  const err = url.searchParams.get('error')
  const back = (q) => {
    res.statusCode = 302
    res.setHeader('location', `${APP_URL}/?gcal=${q}`)
    res.end()
  }
  if (err || !code) return back('error')

  try {
    const body = new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: 'authorization_code',
    })
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    })
    const j = await r.json()
    if (!r.ok || !j.refresh_token) return back('error')
    await saveRefreshToken(j.refresh_token)
    return back('connected')
  } catch {
    return back('error')
  }
}
