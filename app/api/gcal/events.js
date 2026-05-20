// Lista los eventos del Google Calendar del usuario (próximos ~21 días)
// para el tab Calendario. Solo lectura.
import { getAccessToken, gcal, json } from '../_util.js'

export default async function handler(req, res) {
  const token = await getAccessToken()
  if (!token) return json(res, 200, { connected: false, events: [] })

  const url = new URL(req.url, 'http://x')
  const now = new Date()
  const qFrom = url.searchParams.get('from')
  const qTo = url.searchParams.get('to')
  const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get('days') || '21', 10)))
  // Por defecto: desde hace 8 días (cubre la semana en curso) hasta +days.
  const timeMin = qFrom
    ? new Date(qFrom).toISOString()
    : new Date(now.getTime() - 8 * 86400000).toISOString()
  const timeMax = qTo
    ? new Date(qTo).toISOString()
    : new Date(now.getTime() + days * 86400000).toISOString()

  const r = await gcal(
    token,
    `/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${encodeURIComponent(
      timeMin
    )}&timeMax=${encodeURIComponent(timeMax)}`
  )
  if (!r.ok) return json(res, 502, { error: 'list_fail', detail: await r.text() })
  const items = (await r.json()).items || []
  const events = items.map((e) => ({
    id: e.id,
    summary: e.summary || '(sin título)',
    allDay: !e.start?.dateTime,
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    location: e.location || '',
    description: (e.description || '').slice(0, 600),
    htmlLink: e.htmlLink || '',
    mine: e.extendedProperties?.private?.etApp === 'elite-tracker',
  }))
  return json(res, 200, { connected: true, events })
}
