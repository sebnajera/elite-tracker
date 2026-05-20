// Asistente: revisa el Google Calendar y detecta choques con los bloques
// fijos del tracker (Producción 09:00-12:00, Gym 12:30-14:00, Lun-Vie),
// y propone el mejor reacomodo del mismo día. Lo dispara el cron diario
// y también el botón "Revisar ahora" desde la app.
import { getAccessToken, gcal, json, saveReview } from '../_util.js'

const TZ = 'America/Mexico_City'
const PROD = { start: 540, end: 720, label: 'Producción 9-12' } // min del día
const GYM = { start: 750, end: 840, label: 'Gym 12:30-14:00' }
const WORK = [450, 1110] // 07:30 – 18:30
const RESERVED = [
  [360, 480], // 06:00-08:00 bebé/desayuno
  [480, 540], // 08:00-09:00 café/plan
  [840, 930], // 14:00-15:30 almuerzo
]
const pad = (n) => String(n).padStart(2, '0')
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

// Partes locales (fecha + minutos del día) de un ISO en la TZ del usuario.
function localParts(iso) {
  const d = new Date(iso)
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const g = (t) => f.find((p) => p.type === t).value
  return { date: `${g('year')}-${g('month')}-${g('day')}`, min: +g('hour') * 60 + +g('minute') }
}
const overlap = (a1, a2, b1, b2) => a1 < b2 && b1 < a2

function findSlot(dur, busy, avoid) {
  const blocked = [...busy, ...RESERVED, ...avoid].sort((a, b) => a[0] - b[0])
  let cur = WORK[0]
  for (const [s, e] of blocked) {
    if (s - cur >= dur) return [cur, cur + dur]
    cur = Math.max(cur, e)
  }
  if (WORK[1] - cur >= dur) return [cur, cur + dur]
  return null
}

export default async function handler(req, res) {
  const token = await getAccessToken()
  if (!token) return json(res, 200, { connected: false, conflicts: [], generatedAt: null })

  const now = new Date()
  const timeMin = now.toISOString()
  const timeMax = new Date(now.getTime() + 14 * 86400000).toISOString()
  const r = await gcal(
    token,
    `/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${encodeURIComponent(
      timeMin
    )}&timeMax=${encodeURIComponent(timeMax)}`
  )
  if (!r.ok) return json(res, 502, { error: 'list_fail', detail: await r.text() })
  const items = (await r.json()).items || []

  // Eventos del usuario por fecha (ignora all-day y los que creó la app)
  const byDate = {}
  for (const e of items) {
    if (e.extendedProperties?.private?.etApp === 'elite-tracker') continue
    if (!e.start?.dateTime || !e.end?.dateTime) continue
    const s = localParts(e.start.dateTime)
    const en = localParts(e.end.dateTime)
    if (s.date !== en.date) continue
    ;(byDate[s.date] ||= []).push({ s: s.min, e: en.min, summary: e.summary || '(sin título)' })
  }

  const conflicts = []
  // Doble-booking: dos eventos del usuario encimados el mismo día (cualquier día, incl. finde)
  for (const [date, list] of Object.entries(byDate)) {
    const evs = [...list].sort((a, b) => a.s - b.s)
    for (let a = 0; a < evs.length; a++) {
      for (let b = a + 1; b < evs.length; b++) {
        if (evs[a].e > evs[b].s) {
          conflicts.push({
            date,
            block: 'overlap',
            blockLabel: 'Eventos encimados',
            conflictWith: [
              { summary: evs[a].summary, start: hhmm(evs[a].s), end: hhmm(evs[a].e) },
              { summary: evs[b].summary, start: hhmm(evs[b].s), end: hhmm(evs[b].e) },
            ],
            suggestion: {
              kind: 'move',
              block: 'overlap',
              text: `"${evs[a].summary}" y "${evs[b].summary}" se enciman. Decide cuál mueves o a cuál entras.`,
            },
          })
          break // un aviso por evento es suficiente
        }
      }
    }
  }
  for (let i = 0; i < 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    const wd = ((d.getDay() + 6) % 7) + 1
    if (wd > 5) continue
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const evs = byDate[date] || []
    for (const blk of [PROD, GYM]) {
      const hits = evs.filter((ev) => overlap(ev.s, ev.e, blk.start, blk.end))
      if (!hits.length) continue
      const dur = blk.end - blk.start
      const busy = evs.map((ev) => [ev.s, ev.e])
      const avoid = blk === PROD ? [[GYM.start, GYM.end]] : [[PROD.start, PROD.end]]
      const slot = findSlot(dur, busy, avoid)
      let suggestion
      if (slot && (slot[0] !== blk.start || slot[1] !== blk.end)) {
        suggestion = {
          kind: 'shift',
          block: blk === PROD ? 'prod' : 'gym',
          newStart: hhmm(slot[0]),
          newEnd: hhmm(slot[1]),
          text: `Mover ${blk.label} a ${hhmm(slot[0])}–${hhmm(slot[1])} ese día (hueco libre).`,
        }
      } else {
        suggestion = {
          kind: 'move',
          block: blk === PROD ? 'prod' : 'gym',
          text:
            blk === PROD
              ? 'No hay hueco ese día → mover el deliverable al siguiente día hábil libre.'
              : 'No hay hueco ese día → hacer gym otro día de la semana.',
        }
      }
      conflicts.push({
        date,
        block: blk === PROD ? 'prod' : 'gym',
        blockLabel: blk.label,
        conflictWith: hits.map((h) => ({
          summary: h.summary,
          start: hhmm(h.s),
          end: hhmm(h.e),
        })),
        suggestion,
      })
    }
  }

  const payload = { connected: true, generatedAt: new Date().toISOString(), conflicts }
  await saveReview(payload) // best-effort; muestra "última revisión" aunque la app esté cerrada
  return json(res, 200, payload)
}
