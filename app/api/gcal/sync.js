import { getAccessToken, gcal, json } from '../_util.js'

const TAG = 'elite-tracker'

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

  const { events = [], timeZone = 'America/Mexico_City' } = await readBody(req)

  // Ventana: desde ayer hasta +70 días
  const now = new Date()
  const timeMin = new Date(now.getTime() - 86400000).toISOString()
  const timeMax = new Date(now.getTime() + 70 * 86400000).toISOString()

  // 1. Eventos existentes que creó la app
  const listR = await gcal(
    token,
    `/calendars/primary/events?privateExtendedProperty=etApp%3D${TAG}&singleEvents=true&maxResults=2500&timeMin=${encodeURIComponent(
      timeMin
    )}&timeMax=${encodeURIComponent(timeMax)}`
  )
  if (!listR.ok) return json(res, 502, { error: 'list_fail', detail: await listR.text() })
  const existing = (await listR.json()).items || []
  const byEtid = {}
  for (const e of existing) {
    const k = e.extendedProperties?.private?.etid
    if (k) byEtid[k] = e
  }

  const desiredKeys = new Set(events.map((e) => e.etid))
  let created = 0
  let updated = 0
  let deleted = 0

  // 2. Upsert de los deseados
  for (const ev of events) {
    const payload = {
      summary: ev.title,
      description: ev.description || 'Elite Tracker',
      extendedProperties: { private: { etApp: TAG, etid: ev.etid } },
    }
    if (ev.allDay) {
      payload.start = { date: ev.date }
      const d = new Date(ev.date + 'T00:00:00')
      d.setDate(d.getDate() + 1)
      payload.end = { date: d.toISOString().slice(0, 10) }
    } else {
      payload.start = { dateTime: `${ev.date}T${ev.start}:00`, timeZone }
      payload.end = { dateTime: `${ev.date}T${ev.end}:00`, timeZone }
    }
    const found = byEtid[ev.etid]
    if (found) {
      const r = await gcal(token, `/calendars/primary/events/${found.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      if (r.ok) updated++
    } else {
      const r = await gcal(token, `/calendars/primary/events`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (r.ok) created++
    }
  }

  // 3. Borrar los que la app creó pero ya no están en el tracker
  for (const e of existing) {
    const k = e.extendedProperties?.private?.etid
    if (k && !desiredKeys.has(k)) {
      const r = await gcal(token, `/calendars/primary/events/${e.id}`, { method: 'DELETE' })
      if (r.ok || r.status === 410) deleted++
    }
  }

  return json(res, 200, { ok: true, created, updated, deleted })
}
