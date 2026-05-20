// Crea UN evento real en el Google Calendar del usuario (lo propone el
// asistente y el usuario lo autoriza). No se etiqueta como elite-tracker:
// así el sync NO lo borra y el review SÍ lo checa por conflictos, igual
// que cualquier evento normal del usuario.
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

  const {
    title,
    date,
    start,
    end,
    allDay = false,
    location = '',
    description = '',
    timeZone = 'America/Mexico_City',
  } = await readBody(req)

  if (!title || !date) return json(res, 400, { error: 'faltan_datos', message: 'title y date son obligatorios' })

  const payload = {
    summary: title,
    location,
    description: description || 'Creado por tu asistente (Elite Tracker)',
    extendedProperties: { private: { etSource: 'asistente' } },
  }
  if (allDay) {
    payload.start = { date }
    const d = new Date(date + 'T00:00:00')
    d.setDate(d.getDate() + 1)
    payload.end = { date: d.toISOString().slice(0, 10) }
  } else {
    if (!start || !end) return json(res, 400, { error: 'faltan_datos', message: 'start y end son obligatorios para evento con hora' })
    payload.start = { dateTime: `${date}T${start}:00`, timeZone }
    payload.end = { dateTime: `${date}T${end}:00`, timeZone }
  }

  const r = await gcal(token, `/calendars/primary/events`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  if (!r.ok) return json(res, 502, { error: 'create_fail', detail: await r.text() })
  const ev = await r.json()
  return json(res, 200, { ok: true, id: ev.id, htmlLink: ev.htmlLink || '' })
}
