import { GOOGLE_CLIENT_ID, REDIRECT_URI, SCOPE, APP_URL } from '../_util.js'

export default function handler(req, res) {
  const missing = []
  if (!GOOGLE_CLIENT_ID) missing.push('GOOGLE_CLIENT_ID')
  if (!APP_URL) missing.push('APP_URL')
  if (missing.length) {
    res.statusCode = 500
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end(
      `<body style="font-family:system-ui;background:#07070d;color:#f6f6fb;padding:40px;line-height:1.6">
      <h2>Falta configuración en Vercel</h2>
      <p>Estas variables de entorno no están llegando a la función:</p>
      <pre style="color:#ff8a4d">${missing.join('\n')}</pre>
      <p>Agrégalas en Vercel → Settings → Environment Variables (scope Production),
      y <b>haz un Redeploy</b> (las env vars solo aplican en deploys nuevos).
      <code>redirect_uri</code> que usará: <code>${REDIRECT_URI || '(vacío)'}</code></p>
      </body>`
    )
    return
  }
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent', // fuerza refresh_token siempre
    include_granted_scopes: 'true',
  })
  res.statusCode = 302
  res.setHeader('location', `https://accounts.google.com/o/oauth2/v2/auth?${params}`)
  res.end()
}
