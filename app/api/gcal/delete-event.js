// Borra UN evento del Google Calendar del usuario por id. Lo propone el
// asistente y el usuario lo autoriza (nunca por iniciativa propia).
import { getAccessToken, gcal, json } from '../_util.js'

function readBody(req) {
  return new Promise((resolve) => {
    let d = ''
    req.on('data', (c) => (d += c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(d || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' })
  const token = await getAccessToken()
  if (!token) return json(res, 401, { error: 'no_conectado' })

  const { eventId } = await readBody(req)
  if (!eventId) return json(res, 400, { error: 'faltan_datos', message: 'eventId es obligatorio' })

  const r = await gcal(token, `/calendars/primary/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
  })
  if (!r.ok && r.status !== 410)
    return json(res, 502, { error: 'delete_fail', detail: await r.text() })
  return json(res, 200, { ok: true })
}
