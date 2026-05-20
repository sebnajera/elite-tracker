import {
  AppState,
  Card,
  ChannelId,
  Config,
  DAILY_BLOCKS,
  DayCheck,
  FilmingSession,
  Funnel,
  ScheduleBlock,
  SESSION_CYCLE,
  SESSION_ORDER,
  SESSION_DEFS,
  SessionType,
  WEEKDAY_PLAN,
} from './types'

export const pad = (n: number) => String(n).padStart(2, '0')

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
export function weekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const ys = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const wk = Math.ceil(((t.getTime() - ys.getTime()) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${pad(wk)}`
}
export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/* ---------- Sesiones de filmación ---------- */

export function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m
}
function weeksFromAnchor(anchorKey: string, d: Date): number {
  const a = mondayOf(parseKey(anchorKey)).getTime()
  const m = mondayOf(d).getTime()
  return Math.round((m - a) / (7 * 86400000))
}
// Qué sesión IG corre un lunes dado según el ancla (null si antes del ancla
// o no es lunes). Ciclo S1→S2→S3A→S3B repitiendo.
export function mondaySession(d: Date, anchorKey: string): SessionType | null {
  if (((d.getDay() + 6) % 7) + 1 !== 1) return null
  const w = weeksFromAnchor(anchorKey, d)
  if (w < 0) return null
  return SESSION_CYCLE[w % SESSION_CYCLE.length]
}

// Fecha (lunes) en que cae una sesión dentro del mes de ref. Si no cae en
// ese mes, la próxima ocurrencia hacia adelante.
export function scheduledDateFor(cfg: Config, type: SessionType, ref: Date): string {
  const idx = SESSION_CYCLE.indexOf(type)
  const monthStart = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const anchorMon = mondayOf(parseKey(cfg.rotationAnchor))
  // primer lunes >= inicio de mes
  let m = mondayOf(monthStart)
  if (m < monthStart) m = new Date(m.getFullYear(), m.getMonth(), m.getDate() + 7)
  let best: Date | null = null
  for (let i = 0; i < 6; i++) {
    const cur = new Date(m.getFullYear(), m.getMonth(), m.getDate() + i * 7)
    const w = Math.round((mondayOf(cur).getTime() - anchorMon.getTime()) / (7 * 86400000))
    if (w >= 0 && w % SESSION_CYCLE.length === idx) {
      if (cur.getMonth() === ref.getMonth()) return dateKey(cur)
      if (!best) best = cur
    }
  }
  if (best) return dateKey(best)
  // fallback: primera ocurrencia >= ancla con ese índice
  const fb = new Date(anchorMon.getFullYear(), anchorMon.getMonth(), anchorMon.getDate() + idx * 7)
  return dateKey(fb)
}

// Devuelve las 4 sesiones del mes (las guardadas + las que falten generadas).
export function monthSessions(state: AppState, ref: Date): FilmingSession[] {
  const mk = monthKey(ref)
  return SESSION_ORDER.map((type) => {
    const found = state.sessions.find((s) => s.month === mk && s.type === type)
    if (found) return found
    return {
      id: `${mk}:${type}`,
      type,
      month: mk,
      scheduledDate: scheduledDateFor(state.config, type, ref),
      completedDate: null,
      bankedVideos: 0,
    }
  })
}

export type SessionStatus = 'done' | 'today' | 'overdue' | 'scheduled'
export function sessionStatus(s: FilmingSession): SessionStatus {
  if (s.completedDate) return 'done'
  const today = dateKey(new Date())
  if (s.scheduledDate === today) return 'today'
  if (s.scheduledDate < today) return 'overdue'
  return 'scheduled'
}

export function sessionsDone(state: AppState, ref: Date): number {
  return monthSessions(state, ref).filter((s) => s.completedDate).length
}

/* ---------- Banco + posteo ---------- */
// Banco global: videos filmados (sesiones hechas) menos posts publicados.
export function bankCount(state: AppState): number {
  const filmed = state.sessions
    .filter((s) => s.completedDate)
    .reduce((a, s) => a + s.bankedVideos, 0)
  return Math.max(0, filmed - state.posts.length)
}

export function postsThisWeek(state: AppState, ref: Date, funnel?: Funnel): number {
  const wk = weekKey(ref)
  return state.posts.filter(
    (p) => weekKey(parseKey(p.date)) === wk && (!funnel || p.funnel === funnel)
  ).length
}
export function postsThisMonth(state: AppState, ref: Date): number {
  const mk = monthKey(ref)
  return state.posts.filter((p) => monthKey(parseKey(p.date)) === mk).length
}

/* ---------- Kanban YT / Podcast ---------- */
export function publishedIn(
  cards: Card[],
  channel: ChannelId,
  pred: (d: Date) => boolean
): number {
  return cards.filter(
    (c) => c.channel === channel && c.publishedAt && pred(new Date(c.publishedAt))
  ).length
}
export function publishedThisMonth(cards: Card[], ch: ChannelId, ref: Date): number {
  const mk = monthKey(ref)
  return publishedIn(cards, ch, (d) => monthKey(d) === mk)
}
export function publishedThisWeek(cards: Card[], ch: ChannelId, ref: Date): number {
  const wk = weekKey(ref)
  return publishedIn(cards, ch, (d) => weekKey(d) === wk)
}
export function paceFor(state: AppState, ch: ChannelId, ref: Date) {
  const done = publishedThisMonth(state.cards, ch, ref)
  const goal = state.config.goals[ch].monthly
  const dim = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()
  const dom = ref.getDate()
  const projected = dom > 0 ? Math.round((done / dom) * dim) : 0
  const onPaceTarget = Math.round((goal / dim) * dom)
  return { done, projected, onPaceTarget }
}

/* ---------- Actividad (heatmap) ---------- */
// Sesión filmada pesa fuerte (es la palanca). Post y card-move pesan 1.
export function activityByDay(state: AppState): Map<string, number> {
  const m = new Map<string, number>()
  const bump = (k: string, w = 1) => m.set(k, (m.get(k) ?? 0) + w)
  for (const c of state.cards) {
    bump(dateKey(new Date(c.createdAt)))
    for (const h of c.history) bump(dateKey(new Date(h.at)))
  }
  for (const p of state.posts) bump(p.date)
  for (const s of state.sessions) {
    if (s.completedDate) bump(s.completedDate, Math.max(4, Math.round(s.bankedVideos / 4)))
  }
  for (const [k, dc] of Object.entries(state.dayChecks)) {
    if (dc.produccion) bump(k)
    if (dc.deliverable) bump(k, 2)
  }
  for (const [k, hs] of Object.entries(state.habitLog)) {
    for (const done of Object.values(hs)) if (done) bump(k)
  }
  return m
}
export function activityLevel(c: number): 0 | 1 | 2 | 3 | 4 {
  if (c <= 0) return 0
  if (c === 1) return 1
  if (c <= 3) return 2
  if (c <= 6) return 3
  return 4
}
export function streak(activity: Map<string, number>): number {
  let n = 0
  const cur = new Date()
  if (!activity.get(dateKey(cur))) cur.setDate(cur.getDate() - 1)
  for (let i = 0; i < 730; i++) {
    if (activity.get(dateKey(cur))) {
      n++
      cur.setDate(cur.getDate() - 1)
    } else break
  }
  return n
}
export function heatmapWeeks(
  activity: Map<string, number>,
  weeks = 53
): { date: Date; level: number; count: number }[][] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const endMonday = new Date(today)
  endMonday.setDate(endMonday.getDate() - ((endMonday.getDay() + 6) % 7))
  const cols: { date: Date; level: number; count: number }[][] = []
  for (let w = weeks - 1; w >= 0; w--) {
    const col: { date: Date; level: number; count: number }[] = []
    for (let d = 0; d < 7; d++) {
      const cell = new Date(endMonday)
      cell.setDate(endMonday.getDate() - w * 7 + d)
      const count = cell > today ? -1 : activity.get(dateKey(cell)) ?? 0
      col.push({ date: cell, level: count < 0 ? -1 : activityLevel(count), count })
    }
    cols.push(col)
  }
  return cols
}

/* ---------- Capa de productividad ---------- */
export function weekdayOf(d: Date): number {
  return ((d.getDay() + 6) % 7) + 1 // 1=Lun .. 7=Dom
}
export interface DayPlan {
  weekday: number
  isWeekend: boolean
  kind: string
  deliverableLabel: string
  sessionType: SessionType | null
  blocks: ScheduleBlock[]
}
export function dayPlan(d: Date, anchorKey: string): DayPlan {
  const wd = weekdayOf(d)
  if (wd > 5)
    return {
      weekday: wd,
      isWeekend: true,
      kind: 'libre',
      deliverableLabel: 'Familia y buffer',
      sessionType: null,
      blocks: [],
    }
  const plan = WEEKDAY_PLAN[wd]
  const sess = wd === 1 ? mondaySession(d, anchorKey) : null
  let label = plan.label
  let kind = plan.kind
  if (wd === 1) {
    label = sess
      ? `Batch ${sess.toUpperCase()} · ${SESSION_DEFS[sess].name} (${SESSION_DEFS[sess].targetVideos} videos)`
      : 'Lunes sin sesión → prep / buffer / operación'
    if (!sess) kind = 'prep'
  }
  const blocks = DAILY_BLOCKS.map((b) =>
    b.kind === 'produccion' ? { ...b, label: `PRODUCCIÓN · ${label}` } : b
  )
  return { weekday: wd, isWeekend: false, kind, deliverableLabel: label, sessionType: sess, blocks }
}

export function weekDates(ref: Date): Date[] {
  const monday = new Date(ref)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

export function getDayCheck(state: AppState, key: string): DayCheck {
  return state.dayChecks[key] ?? { produccion: false, deliverable: false }
}

/* ---------- Hábitos ---------- */
export function habitDone(state: AppState, key: string, habitId: string): boolean {
  return !!state.habitLog[key]?.[habitId]
}
export function habitWeekCount(state: AppState, habitId: string, ref: Date): number {
  return weekDates(ref).filter((d) => habitDone(state, dateKey(d), habitId)).length
}
export function habitStreak(state: AppState, habitId: string): number {
  let n = 0
  const cur = new Date()
  if (!habitDone(state, dateKey(cur), habitId)) cur.setDate(cur.getDate() - 1)
  for (let i = 0; i < 730; i++) {
    if (habitDone(state, dateKey(cur), habitId)) {
      n++
      cur.setDate(cur.getDate() - 1)
    } else break
  }
  return n
}
// Long-form se entrega Mar y Jue; Podcast el Mié.
export function deliverablesThisWeek(
  state: AppState,
  ref: Date,
  weekdays: number[]
): number {
  return weekDates(ref).filter(
    (d) => weekdays.includes(weekdayOf(d)) && getDayCheck(state, dateKey(d)).deliverable
  ).length
}

export function monthLabel(d: Date): string {
  return d
    .toLocaleDateString('es-MX', { month: 'short' })
    .replace(/^./, (c) => c.toUpperCase())
    .replace('.', '')
}
export function fullMonthLabel(d: Date): string {
  return d
    .toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase())
}
export function shortDate(k: string): string {
  return parseKey(k).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })
}

/* ---------- Dashboard: completion / rollup ---------- */
// Items rastreables de un día: Lun-Vie producción+deliverable (2) + hábitos.
// Sáb/Dom solo hábitos.
export function dayScore(
  state: AppState,
  d: Date
): { done: number; total: number; pct: number } {
  const k = dateKey(d)
  const wd = weekdayOf(d)
  const habits = state.config.habits
  let total = habits.length
  let done = habits.filter((h) => habitDone(state, k, h.id)).length
  if (wd <= 5) {
    total += 2
    const c = getDayCheck(state, k)
    if (c.produccion) done++
    if (c.deliverable) done++
  }
  return { done, total, pct: total ? done / total : 0 }
}

export function rangeCompletion(state: AppState, dates: Date[]): number {
  let done = 0
  let total = 0
  for (const d of dates) {
    const s = dayScore(state, d)
    done += s.done
    total += s.total
  }
  return total ? done / total : 0
}

export function lastNDays(n: number, ref = new Date()): Date[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(ref)
    d.setDate(d.getDate() - (n - 1 - i))
    return d
  })
}

export function monthDates(ref: Date): Date[] {
  const y = ref.getFullYear()
  const m = ref.getMonth()
  const dim = new Date(y, m + 1, 0).getDate()
  return Array.from({ length: dim }, (_, i) => new Date(y, m, i + 1))
}

export interface MonthRoll {
  label: string
  pct: number
  sessions: number
  lf: number
  pod: number
  reels: number
}
export function monthlyRollup(state: AppState, monthsBack = 6): MonthRoll[] {
  const out: MonthRoll[] = []
  const now = new Date()
  for (let i = monthsBack - 1; i >= 0; i--) {
    const ref = new Date(now.getFullYear(), now.getMonth() - i, 15)
    const dates = monthDates(ref).filter((d) => d <= now)
    const lf = monthDates(ref).filter(
      (d) => d <= now && [2, 4].includes(weekdayOf(d)) && getDayCheck(state, dateKey(d)).deliverable
    ).length
    const pod = monthDates(ref).filter(
      (d) => d <= now && weekdayOf(d) === 3 && getDayCheck(state, dateKey(d)).deliverable
    ).length
    out.push({
      label: monthLabel(ref),
      pct: rangeCompletion(state, dates),
      sessions: sessionsDone(state, ref),
      lf,
      pod,
      reels: postsThisMonth(state, ref),
    })
  }
  return out
}

// Serie semanal de cumplimiento de un hábito (ratio 0..1) para sparkline.
export function habitWeekSeries(
  state: AppState,
  habitId: string,
  weeks: number
): number[] {
  const target = state.config.habits.find((h) => h.id === habitId)?.weeklyTarget || 7
  const out: number[] = []
  const now = new Date()
  for (let i = weeks - 1; i >= 0; i--) {
    const ref = new Date(now)
    ref.setDate(ref.getDate() - i * 7)
    out.push(Math.min(1, habitWeekCount(state, habitId, ref) / target))
  }
  return out
}

/* ---------- Google Calendar: eventos deseados ---------- */
export interface GEvent {
  etid: string
  title: string
  date: string // YYYY-MM-DD
  start?: string // HH:MM
  end?: string
  allDay?: boolean
  description?: string
}
// Construye lo que el tracker quiere ver en Google Calendar:
// bloque de Producción 9-12 + Gym 12:30-14:00 (Lun-Vie) por `weeks` semanas,
// + las sesiones de batch del mes actual y el siguiente.
export function googleEvents(state: AppState, weeks = 4): GEvent[] {
  const out: GEvent[] = []
  const anchor = state.config.rotationAnchor
  const start = mondayOf(new Date())
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    if (weekdayOf(d) > 5) continue
    const k = dateKey(d)
    const p = dayPlan(d, anchor)
    const ov = state.blockOverrides[k] || {}
    out.push({
      etid: `prod-${k}`,
      title: `🎬 ${p.deliverableLabel}`,
      date: k,
      start: ov.prodStart || '09:00',
      end: ov.prodEnd || '12:00',
      description: 'Bloque de producción · Elite Tracker',
    })
    out.push({
      etid: `gym-${k}`,
      title: '🏋️ Gym',
      date: k,
      start: ov.gymStart || '12:30',
      end: ov.gymEnd || '14:00',
      description: 'Elite Tracker',
    })
  }
  const now = new Date()
  for (const mref of [now, new Date(now.getFullYear(), now.getMonth() + 1, 15)]) {
    for (const s of monthSessions(state, mref)) {
      const def = SESSION_DEFS[s.type]
      out.push({
        etid: `batch-${s.month}-${s.type}`,
        title: `📸 BATCH ${s.type.toUpperCase()} · ${def.name} (${def.targetVideos} videos)`,
        date: s.scheduledDate,
        allDay: true,
        description: def.shotlist.map((x) => `${x.count}× ${x.format}`).join(' · '),
      })
    }
  }
  return out
}

/* ---------- Contexto para el asistente ---------- */
export function assistantContext(state: AppState): string {
  const today = new Date()
  const tk = dateKey(today)
  const p = dayPlan(today, state.config.rotationAnchor)
  const chk = getDayCheck(state, tk)
  const L: string[] = []
  L.push(`Fecha: ${tk} (${p.isWeekend ? 'fin de semana' : 'día hábil'}).`)
  L.push(`Plan de hoy: ${p.deliverableLabel}.`)
  if (!p.isWeekend)
    L.push(
      `Checks hoy → Producción: ${chk.produccion ? 'sí' : 'no'}, Deliverable: ${
        chk.deliverable ? 'sí' : 'no'
      }.`
    )
  const ov = state.blockOverrides[tk]
  if (ov) L.push(`Override de horario hoy: ${JSON.stringify(ov)}.`)
  L.push(
    'Hábitos (id · nombre · hoy · semana/meta · racha): ' +
      state.config.habits
        .map(
          (h) =>
            `${h.id}·${h.name}·${habitDone(state, tk, h.id) ? 'hecho' : 'pendiente'}·${habitWeekCount(
              state,
              h.id,
              today
            )}/${h.weeklyTarget}·🔥${habitStreak(state, h.id)}`
        )
        .join(' | ')
  )
  L.push(
    `Esta semana: Long-form ${deliverablesThisWeek(state, today, [2, 4])}/2, Podcast ${deliverablesThisWeek(
      state,
      today,
      [3]
    )}/1.`
  )
  L.push(
    `Instagram: ${sessionsDone(state, today)}/4 sesiones de batch este mes · banco ${bankCount(
      state
    )} reels · ${postsThisMonth(state, today)} posts este mes.`
  )
  const sess = monthSessions(state, today)
    .map(
      (s) =>
        `${s.type.toUpperCase()} ${s.completedDate ? '✓' : 'pend ' + shortDate(s.scheduledDate)}`
    )
    .join(', ')
  L.push(`Sesiones del mes: ${sess}.`)
  L.push(
    `Cumplimiento: hoy ${Math.round(dayScore(state, today).pct * 100)}%, semana ${Math.round(
      rangeCompletion(state, weekDates(today).filter((d) => d <= today)) * 100
    )}%.`
  )
  L.push(`Reglas: Producción 9-12 sagrada. Gym 12:30-14. Bloques familiares fijos 6-9 y 14-15:30.`)
  return L.join('\n')
}

export { SESSION_DEFS }
