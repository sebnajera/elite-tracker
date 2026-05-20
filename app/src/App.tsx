import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppState,
  Card,
  ChannelId,
  DayCheck,
  defaultState,
  DONE_STAGE,
  FilmingSession,
  FORMATS,
  formatById,
  Funnel,
  IGPost,
  SESSION_DEFS,
  STAGES,
  StageId,
} from './types'
import { loadState, saveState, cloudEnabled } from './storage'
import {
  ACTIVE_LOG_PHRASES,
  coachPhraseFor,
  DAY_COMPLETE_PHRASES,
  FILM_SESSION_PHRASES,
  MONTH_COVERED_PHRASES,
  MONTH_GOAL_PHRASES,
  STREAK_PHRASES,
  SURPRISE_PHRASES,
  WEEK_GOAL_PHRASES,
  pick,
} from './phrases'
import {
  activityByDay,
  assistantContext,
  bankCount,
  dateKey,
  dayPlan,
  dayScore,
  deliverablesThisWeek,
  fullMonthLabel,
  getDayCheck,
  habitDone,
  habitStreak,
  habitWeekCount,
  habitWeekSeries,
  heatmapWeeks,
  lastNDays,
  monthDates,
  monthKey,
  monthLabel,
  googleEvents,
  monthlyRollup,
  monthSessions,
  paceFor,
  parseKey,
  postsThisMonth,
  rangeCompletion,
  postsThisWeek,
  publishedThisMonth,
  publishedThisWeek,
  scheduledDateFor,
  sessionsDone,
  sessionStatus,
  shortDate,
  streak,
  uid,
  weekDates,
  weekKey,
} from './lib'
import { celebrate } from './confetti'
import { Bars, Sparkline, Trend } from './Charts'

type Tab = 'inicio' | 'instagram' | 'tablero' | 'calendario' | 'metas'
const PASSCODE = (import.meta.env.VITE_PASSCODE as string | undefined) || ''

function Ring({
  value,
  max,
  size = 116,
  stroke = 11,
  label,
  sub,
}: {
  value: number
  max: number
  size?: number
  stroke?: number
  label: string
  sub?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max <= 0 ? 0 : Math.min(1, value / max)
  const done = pct >= 1
  return (
    <div className="ring">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--track)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={done ? 'var(--gold)' : 'var(--accent)'}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .6s ease, stroke .3s' }}
        />
      </svg>
      <div className="ring-center">
        <strong>{label}</strong>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}

function Collapsible({
  title,
  storageKey,
  defaultOpen = true,
  children,
}: {
  title: React.ReactNode
  storageKey: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  const key = 'motor-collapse:' + storageKey
  const [open, setOpen] = useState(() => {
    const v = localStorage.getItem(key)
    return v === null ? defaultOpen : v === '1'
  })
  const toggle = () => {
    setOpen((o) => {
      const n = !o
      try {
        localStorage.setItem(key, n ? '1' : '0')
      } catch {
        /* quota */
      }
      return n
    })
  }
  return (
    <section className="collap">
      <button className="collap-head" onClick={toggle}>
        <span className="ttl">{title}</span>
        <span className={`chev ${open ? 'open' : ''}`}>▾</span>
      </button>
      {open && <div className="collap-body">{children}</div>}
    </section>
  )
}

type EvtDetail = {
  title: string
  tag?: string
  meta?: string[]
  shotlist?: { format: string; count: number }[]
  desc?: string
  link?: string
}

function EventModal({ d, onClose }: { d: EvtDetail; onClose: () => void }) {
  return (
    <div className="evt-overlay" onClick={onClose}>
      <div className="evt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="evt-head">
          {d.tag && <span className="evt-tag">{d.tag}</span>}
          <button className="evt-x" onClick={onClose}>
            ✕
          </button>
        </div>
        <h2 className="evt-title">{d.title}</h2>
        {d.meta?.map((m, i) => (
          <p key={i} className="evt-meta">
            {m}
          </p>
        ))}
        {d.shotlist && d.shotlist.length > 0 && (
          <div className="evt-shot">
            <p className="evt-shot-h">Qué se filma</p>
            {d.shotlist.map((s, i) => (
              <div key={i} className="evt-shot-row">
                <span className="evt-shot-n">{s.count}×</span>
                <span>{s.format}</span>
              </div>
            ))}
            <div className="evt-shot-total">
              Total: {d.shotlist.reduce((a, s) => a + s.count, 0)} videos
            </div>
          </div>
        )}
        {d.desc && <p className="evt-desc">{d.desc}</p>}
        {d.link && (
          <a className="evt-link" href={d.link} target="_blank" rel="noreferrer">
            Abrir en Google Calendar ↗
          </a>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [state, setState] = useState<AppState | null>(null)
  const [tab, setTab] = useState<Tab>('inicio')
  const [unlocked, setUnlocked] = useState(
    !PASSCODE || localStorage.getItem('el-motor-trusted') === '1'
  )
  const [toast, setToast] = useState<{ level: number; text: string } | null>(null)
  const [evt, setEvt] = useState<EvtDetail | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    loadState().then(setState)
  }, [])
  useEffect(() => {
    if (state) saveState(state)
  }, [state])

  function showToast(level: number, text: string) {
    setToast({ level, text })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), level >= 3 ? 8000 : 5000)
  }

  if (!state) return <div className="boot">Cargando el motor…</div>
  if (!unlocked) return <Gate onUnlock={() => setUnlocked(true)} />

  // Recompensa NO predecible: el confetti y el mensaje varían siempre,
  // a veces escala sin avisar, a veces sorprende, a veces solo chispa.
  const reward = (level: number, text: string) => {
    celebrate(level)
    const r = Math.random()
    showToast(level, r < 0.22 ? pick(SURPRISE_PHRASES) : r < 0.34 ? pick(STREAK_PHRASES) : text)
  }
  // Registro rutinario: refuerzo intermitente (variable-ratio).
  const tick = () => {
    celebrate(1)
    const r = Math.random()
    if (r < 0.34) return // a veces nada → mantiene la sorpresa
    if (r < 0.52) showToast(1, pick(SURPRISE_PHRASES))
    else if (r < 0.72) showToast(1, pick(STREAK_PHRASES))
    else showToast(1, pick(ACTIVE_LOG_PHRASES))
  }
  const markCelebrated = (key: string) =>
    setState((s) => (s ? { ...s, celebrations: { ...s.celebrations, [key]: true } } : s))

  const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365]
  const checkStreakMilestone = (next: AppState) => {
    const n = streak(activityByDay(next))
    if (STREAK_MILESTONES.includes(n) && !next.celebrations[`streak:${n}`]) {
      reward(3, `🔥 Racha de ${n} días. ${pick(STREAK_PHRASES)}`)
      markCelebrated(`streak:${n}`)
      return true
    }
    return false
  }

  /* ---- Productividad: check de bloque diario ---- */
  const toggleCheck = (key: string, field: keyof DayCheck) => {
    const cur = getDayCheck(state, key)
    const updated: DayCheck = { ...cur, [field]: !cur[field] }
    const dayChecks = { ...state.dayChecks, [key]: updated }
    setState((s) => (s ? { ...s, dayChecks } : s))
    const next = { ...state, dayChecks }
    const ref = new Date()
    if (checkStreakMilestone(next)) return
    // día completo (producción + deliverable)
    if (updated.produccion && updated.deliverable && !state.celebrations[`day2:${key}`]) {
      reward(1, pick(DAY_COMPLETE_PHRASES))
      markCelebrated(`day2:${key}`)
      return
    }
    const wk = weekKey(ref)
    const lf = deliverablesThisWeek(next, ref, [2, 4])
    const pod = deliverablesThisWeek(next, ref, [3])
    if (lf >= 2 && !state.celebrations[`lfweek:${wk}`]) {
      reward(2, pick(WEEK_GOAL_PHRASES))
      markCelebrated(`lfweek:${wk}`)
      return
    }
    if (pod >= 1 && !state.celebrations[`podweek:${wk}`]) {
      reward(2, pick(WEEK_GOAL_PHRASES))
      markCelebrated(`podweek:${wk}`)
      return
    }
    tick()
  }

  /* ---- Hábitos diarios ---- */
  const toggleHabit = (key: string, habitId: string) => {
    const day = { ...(state.habitLog[key] ?? {}) }
    day[habitId] = !day[habitId]
    const habitLog = { ...state.habitLog, [key]: day }
    setState((s) => (s ? { ...s, habitLog } : s))
    const next = { ...state, habitLog }
    if (checkStreakMilestone(next)) return
    const h = state.config.habits.find((x) => x.id === habitId)
    const ref = new Date()
    if (h && h.weeklyTarget > 0) {
      const cnt = habitWeekCount(next, habitId, ref)
      const ck = `habitweek:${weekKey(ref)}:${habitId}`
      if (cnt >= h.weeklyTarget && !state.celebrations[ck]) {
        reward(2, `${h.emoji} ${h.name}: meta de la semana. ${pick(WEEK_GOAL_PHRASES)}`)
        markCelebrated(ck)
        return
      }
    }
    tick()
  }

  /* ---- Instagram: filmar sesión ---- */
  const filmSession = (sess: FilmingSession, banked: number) => {
    const now = new Date()
    const completed: FilmingSession = {
      ...sess,
      completedDate: dateKey(now),
      bankedVideos: banked,
    }
    setState((s) => {
      if (!s) return s
      const rest = s.sessions.filter((x) => !(x.month === sess.month && x.type === sess.type))
      return { ...s, sessions: [...rest, completed] }
    })
    const ref = new Date(`${sess.month}-15`)
    const doneAfter = sessionsDone(
      { ...state, sessions: [...state.sessions.filter((x) => !(x.month === sess.month && x.type === sess.type)), completed] },
      ref
    )
    const coverKey = `monthcovered:${sess.month}`
    if (doneAfter >= 4 && !state.celebrations[coverKey]) {
      reward(3, pick(MONTH_COVERED_PHRASES))
      markCelebrated(coverKey)
    } else {
      reward(2, `${pick(FILM_SESSION_PHRASES)} (${doneAfter}/4 sesiones del mes)`)
    }
  }

  const undoSession = (sess: FilmingSession) =>
    setState((s) =>
      s
        ? {
            ...s,
            sessions: s.sessions.filter(
              (x) => !(x.month === sess.month && x.type === sess.type)
            ),
          }
        : s
    )

  /* ---- Instagram: registrar post ---- */
  const addPost = (post: IGPost) => {
    setState((s) => (s ? { ...s, posts: [...s.posts, post] } : s))
    const now = new Date()
    const next = { ...state, posts: [...state.posts, post] }
    const wkTofu = postsThisWeek(next, now, 'tofu')
    const wkMofu = postsThisWeek(next, now, 'mofu')
    const key = `postingweek:${weekKey(now)}`
    if (
      wkTofu >= state.config.posting.tofuPerWeek &&
      wkMofu >= state.config.posting.mofuPerWeek &&
      !state.celebrations[key]
    ) {
      reward(2, pick(WEEK_GOAL_PHRASES))
      markCelebrated(key)
    } else {
      tick()
    }
  }

  /* ---- Kanban yt/podcast ---- */
  const upsertCard = (card: Card) =>
    setState((s) => {
      if (!s) return s
      const i = s.cards.findIndex((c) => c.id === card.id)
      const cards =
        i >= 0 ? s.cards.map((c) => (c.id === card.id ? card : c)) : [...s.cards, card]
      return { ...s, cards }
    })
  const removeCard = (id: string) =>
    setState((s) => (s ? { ...s, cards: s.cards.filter((c) => c.id !== id) } : s))
  const moveCard = (id: string, stage: StageId) => {
    const card = state.cards.find((c) => c.id === id)
    if (!card || card.stage === stage) return
    const now = new Date().toISOString()
    const wasPub = card.stage === DONE_STAGE
    const updated: Card = {
      ...card,
      stage,
      updatedAt: now,
      publishedAt:
        stage === DONE_STAGE ? card.publishedAt ?? now : wasPub ? null : card.publishedAt,
      history: [...card.history, { stage, at: now }],
    }
    upsertCard(updated)
    if (stage === DONE_STAGE && !wasPub) {
      const ref = new Date()
      const next = { ...state, cards: state.cards.map((c) => (c.id === id ? updated : c)) }
      const g = state.config.goals[card.channel]
      const mk = `kmonth:${monthKey(ref)}:${card.channel}`
      const wk = `kweek:${weekKey(ref)}:${card.channel}`
      if (g.monthly > 0 && publishedThisMonth(next.cards, card.channel, ref) >= g.monthly && !state.celebrations[mk]) {
        reward(3, pick(MONTH_GOAL_PHRASES))
        markCelebrated(mk)
      } else if (g.weekly > 0 && publishedThisWeek(next.cards, card.channel, ref) >= g.weekly && !state.celebrations[wk]) {
        reward(2, pick(WEEK_GOAL_PHRASES))
        markCelebrated(wk)
      } else {
        reward(1, pick(DAY_COMPLETE_PHRASES))
      }
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⚙</span>
          <div>
            <h1>ELITE TRACKER</h1>
            <p>{cloudEnabled() ? 'Sync en la nube' : 'Local (este dispositivo)'}</p>
          </div>
        </div>
        <nav>
          {(['inicio', 'instagram', 'tablero', 'calendario', 'metas'] as Tab[]).map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t === 'inicio'
                ? 'Inicio'
                : t === 'instagram'
                ? '📸 Instagram'
                : t === 'tablero'
                ? 'Tablero'
                : t === 'calendario'
                ? 'Calendario'
                : 'Metas'}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {tab === 'inicio' && (
          <>
            <AsistentePanel state={state} setState={setState} />
            <Semana
              state={state}
              onToggle={toggleCheck}
              onToggleHabit={toggleHabit}
              onEvt={setEvt}
            />
            <Actividad state={state} onToggleHabit={toggleHabit} />
          </>
        )}
        {tab === 'instagram' && (
          <Instagram
            state={state}
            onFilm={filmSession}
            onUndo={undoSession}
            onPost={addPost}
          />
        )}
        {tab === 'tablero' && (
          <Tablero state={state} onUpsert={upsertCard} onMove={moveCard} onRemove={removeCard} />
        )}
        {tab === 'calendario' && <CalendarTab onEvt={setEvt} />}
        {tab === 'metas' && <Metas state={state} setState={setState} />}
      </main>

      {toast && (
        <div className={`toast lvl${toast.level}`} onClick={() => setToast(null)}>
          <span className="toast-tag">
            {toast.level >= 3 ? 'MES CUBIERTO' : toast.level === 2 ? 'META' : 'HECHO'}
          </span>
          <p>{toast.text}</p>
        </div>
      )}

      {evt && <EventModal d={evt} onClose={() => setEvt(null)} />}
      <AssistantWidget state={state} setState={setState} />
    </div>
  )
}

/* ================= ASISTENTE (chat) ================= */
type Msg = { role: 'user' | 'assistant'; content: any }

async function applyAction(
  input: any,
  state: AppState,
  setState: React.Dispatch<React.SetStateAction<AppState | null>>
): Promise<{ ok: boolean; msg: string; next?: AppState }> {
  const today = new Date()
  const tk = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`
  const date = input.date || tk
  let next: AppState = state
  if (input.tipo === 'crear_evento') {
    const title = input.titulo || input.resumen
    if (!title) return { ok: false, msg: 'Falta el título del evento.' }
    try {
      const res = await fetch('/api/gcal/create-event', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          date,
          start: input.start,
          end: input.end,
          allDay: !!input.allDay,
          location: input.ubicacion || '',
          description: input.descripcion || '',
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok)
        return {
          ok: false,
          msg:
            j?.error === 'no_conectado'
              ? 'No estás conectado a Google Calendar (Metas → Conectar).'
              : `No se pudo crear el evento (${j?.message || j?.error || res.status}).`,
        }
      const when = input.allDay
        ? `${date} (todo el día)`
        : `${date} ${input.start}–${input.end}`
      return { ok: true, msg: `Evento "${title}" creado en tu Google Calendar: ${when}.` }
    } catch (e) {
      return { ok: false, msg: `Error de red al crear el evento (${String(e)}).` }
    }
  }
  if (input.tipo === 'borrar_evento') {
    if (!input.eventId) return { ok: false, msg: 'Falta el id del evento a borrar.' }
    try {
      const res = await fetch('/api/gcal/delete-event', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: input.eventId }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok)
        return {
          ok: false,
          msg:
            j?.error === 'no_conectado'
              ? 'No estás conectado a Google Calendar (Metas → Conectar).'
              : `No se pudo borrar el evento (${j?.message || j?.error || res.status}).`,
        }
      return { ok: true, msg: `Evento eliminado de tu Google Calendar.` }
    } catch (e) {
      return { ok: false, msg: `Error de red al borrar el evento (${String(e)}).` }
    }
  }
  if (input.tipo === 'marcar_habito' || input.tipo === 'desmarcar_habito') {
    const h = state.config.habits.find((x) => x.id === input.habitId || x.name === input.habitId)
    if (!h) return { ok: false, msg: `No encontré el hábito "${input.habitId}".` }
    const day = { ...(state.habitLog[date] || {}), [h.id]: input.tipo === 'marcar_habito' }
    next = { ...state, habitLog: { ...state.habitLog, [date]: day } }
    setState(next)
    return { ok: true, msg: `${h.name} ${input.tipo === 'marcar_habito' ? 'marcado' : 'desmarcado'} (${date}).`, next }
  }
  if (input.tipo === 'marcar_check') {
    const cur = state.dayChecks[date] || { produccion: false, deliverable: false }
    next = {
      ...state,
      dayChecks: { ...state.dayChecks, [date]: { ...cur, [input.field]: true } },
    }
    setState(next)
    return { ok: true, msg: `Check "${input.field}" marcado (${date}).`, next }
  }
  if (input.tipo === 'mover_bloque') {
    const prev = state.blockOverrides[date] || {}
    const ov =
      input.block === 'prod'
        ? { ...prev, prodStart: input.start, prodEnd: input.end }
        : { ...prev, gymStart: input.start, gymEnd: input.end }
    next = { ...state, blockOverrides: { ...state.blockOverrides, [date]: ov } }
    setState(next)
    fetch('/api/gcal/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events: googleEvents(next, 4), timeZone: 'America/Mexico_City' }),
    }).catch(() => {})
    return {
      ok: true,
      msg: `Bloque ${input.block} movido a ${input.start}-${input.end} (${date}) y re-sincronizado a Google Calendar.`,
      next,
    }
  }
  return { ok: false, msg: 'Acción no reconocida.' }
}

function AssistantWidget({
  state,
  setState,
}: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState | null>>
}) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const recRef = useRef<any>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    bodyRef.current?.scrollTo(0, bodyRef.current.scrollHeight)
  }, [msgs, open, busy])

  const callApi = async (history: Msg[]) => {
    setBusy(true)
    try {
      let ctx = assistantContext(stateRef.current)
      try {
        const er = await fetch('/api/gcal/events?days=35')
        const ej = await er.json()
        if (ej?.connected && Array.isArray(ej.events) && ej.events.length) {
          const list = ej.events
            .slice(0, 60)
            .map(
              (e: any) =>
                `[id:${e.id}] ${e.start}${e.allDay ? ' (todo el día)' : ''} — ${e.summary}`
            )
            .join('\n')
          ctx +=
            `\n\nEVENTOS EN GOOGLE CALENDAR (próximos ~35 días; usa el id exacto para borrar):\n` +
            list
        } else if (ej && ej.connected === false) {
          ctx += `\n\nGoogle Calendar: NO conectado (no puedes crear ni borrar eventos hasta conectar en Metas).`
        }
      } catch {
        /* sin calendario: el asistente sigue funcionando sin esa lista */
      }
      const r = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
          context: ctx,
        }),
      })
      const j = await r.json()
      if (!r.ok) {
        setMsgs((m) => [
          ...m,
          { role: 'assistant', content: [{ type: 'text', text: '⚠️ ' + (j.message || j.error || 'error') }] },
        ])
        return
      }
      setMsgs((m) => [...m, { role: 'assistant', content: j.content }])
    } catch (e) {
      setMsgs((m) => [
        ...m,
        { role: 'assistant', content: [{ type: 'text', text: '⚠️ Sin conexión: ' + String(e) }] },
      ])
    } finally {
      setBusy(false)
    }
  }

  const send = () => {
    const t = input.trim()
    if (!t || busy) return
    const next = [...msgs, { role: 'user' as const, content: t }]
    setMsgs(next)
    setInput('')
    callApi(next)
  }

  const decide = async (toolUse: any, authorize: boolean) => {
    let resultText: string
    if (authorize) {
      const r = await applyAction(toolUse.input, stateRef.current, setState)
      resultText = r.ok ? `EJECUTADO: ${r.msg}` : `NO EJECUTADO: ${r.msg}`
    } else {
      resultText = 'El usuario NO autorizó esta acción.'
    }
    const next: Msg[] = [
      ...msgs,
      {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: resultText }],
      },
    ]
    setMsgs(next)
    callApi(next)
  }

  const mic = () => {
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
    if (!SR) return
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new SR()
    rec.lang = 'es-MX'
    rec.interimResults = false
    rec.onresult = (e: any) => setInput((v) => (v ? v + ' ' : '') + e.results[0][0].transcript)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    rec.start()
    setListening(true)
  }
  const hasSR =
    typeof window !== 'undefined' &&
    !!((window as any).webkitSpeechRecognition || (window as any).SpeechRecognition)

  return (
    <>
      <button className="asst-fab" onClick={() => setOpen((o) => !o)} title="Asistente">
        {open ? '✕' : '✦'}
      </button>
      {open && (
        <div className="asst-panel">
          <div className="asst-head">
            <strong>Asistente ejecutiva</strong>
            <span className="muted small">Claude · contexto en vivo</span>
          </div>
          <div className="asst-body" ref={bodyRef}>
            {msgs.length === 0 && (
              <p className="muted small">
                Háblame por texto o nota de voz. Veo tu tracker, calendario, conflictos y metas.
                Te asesoro y puedo ejecutar acciones si las autorizas.
              </p>
            )}
            {msgs.map((m, i) => {
              if (m.role === 'user' && typeof m.content === 'string')
                return (
                  <div key={i} className="asst-msg user">
                    {m.content}
                  </div>
                )
              if (m.role === 'user') return null // tool_result, no se muestra
              const blocks = Array.isArray(m.content) ? m.content : [{ type: 'text', text: String(m.content) }]
              return (
                <div key={i}>
                  {blocks.map((b: any, j: number) => {
                    if (b.type === 'text' && b.text?.trim())
                      return (
                        <div key={j} className="asst-msg bot">
                          {b.text}
                        </div>
                      )
                    if (b.type === 'tool_use')
                      return (
                        <div key={j} className="asst-prop">
                          <p>💡 Propone: {b.input?.resumen || b.input?.tipo}</p>
                          <div className="asst-prop-act">
                            <button className="primary" onClick={() => decide(b, true)}>
                              Autorizar
                            </button>
                            <button className="ghost" onClick={() => decide(b, false)}>
                              No
                            </button>
                          </div>
                        </div>
                      )
                    return null
                  })}
                </div>
              )
            })}
            {busy && <div className="asst-msg bot muted">…</div>}
          </div>
          <div className="asst-input">
            {hasSR && (
              <button
                className={`asst-mic ${listening ? 'on' : ''}`}
                onClick={mic}
                title="Nota de voz"
              >
                {listening ? '●' : '🎙'}
              </button>
            )}
            <textarea
              rows={1}
              placeholder="Escribe o usa el micrófono…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <button className="primary" onClick={send} disabled={busy || !input.trim()}>
              ➤
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [val, setVal] = useState('')
  const [err, setErr] = useState(false)
  return (
    <div className="boot">
      <form
        className="gate"
        onSubmit={(e) => {
          e.preventDefault()
          if (val === PASSCODE) {
            try {
              localStorage.setItem('el-motor-trusted', '1')
            } catch {
              /* quota */
            }
            onUnlock()
          } else setErr(true)
        }}
      >
        <span className="logo big">⚙</span>
        <h1>EL MOTOR</h1>
        <input
          autoFocus
          type="password"
          placeholder="Passcode"
          value={val}
          onChange={(e) => {
            setVal(e.target.value)
            setErr(false)
          }}
        />
        {err && <small>Incorrecto</small>}
        <button type="submit">Entrar</button>
        <small className="muted" style={{ color: 'var(--muted)' }}>
          Este dispositivo queda recordado. No te volverá a pedir el código aquí.
        </small>
      </form>
    </div>
  )
}

/* ================= SEMANA (productividad) ================= */
const DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function GoalBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.min(100, (value / max) * 100)
  const done = max > 0 && value >= max
  return (
    <div className="gbar">
      <div className="gbar-top">
        <span>{label}</span>
        <span>
          {value}/{max} {done && '🔥'}
        </span>
      </div>
      <div className="prog-bar">
        <div className="prog-fill" style={{ width: `${pct}%`, background: done ? 'var(--gold)' : 'var(--accent)' }} />
      </div>
    </div>
  )
}

function Semana({
  state,
  onToggle,
  onToggleHabit,
  onEvt,
}: {
  state: AppState
  onToggle: (key: string, field: keyof DayCheck) => void
  onToggleHabit: (key: string, habitId: string) => void
  onEvt: (d: EvtDetail) => void
}) {
  const today = new Date()
  const [ref, setRef] = useState(new Date())
  const phrase = useMemo(() => coachPhraseFor(today), [today])
  const tk = dateKey(today)
  const anchor = state.config.rotationAnchor
  const todayPlan = dayPlan(today, anchor)
  const chk = getDayCheck(state, tk)
  const [view, setView] = useState<'dia' | '3' | 'sem'>('sem')
  const span = view === 'dia' ? 1 : view === '3' ? 3 : 7
  const days =
    view === 'sem'
      ? weekDates(ref)
      : Array.from({ length: span }, (_, i) => {
          const d = new Date(ref)
          d.setDate(ref.getDate() + i)
          return d
        })
  const gridDays = view === 'sem' ? days.slice(0, 5) : days
  const shiftRef = (dir: number) =>
    setRef(new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + dir * span))

  // Eventos reales de Google Calendar para unificar con el horario
  const [gcal, setGcal] = useState<
    Record<string, { hm: string; title: string; min: number; bad?: boolean }[]>
  >({})
  useEffect(() => {
    fetch('/api/gcal/events?days=35')
      .then((r) => r.json())
      .then((j) => {
        if (!j?.events) return
        const map: Record<string, { hm: string; title: string; min: number }[]> = {}
        for (const e of j.events) {
          if (e.mine) continue // los bloques del tracker ya se ven aparte
          let date: string
          let hm = 'Todo el día'
          let min = -1
          if (e.allDay) {
            date = String(e.start).slice(0, 10)
          } else {
            // Bucket por fecha LOCAL del navegador (igual que el grid),
            // así el evento cae en su columna sin desfases de zona horaria.
            const d = new Date(e.start)
            date = dateKey(d)
            hm = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
            min = d.getHours() * 60 + d.getMinutes()
          }
          ;(map[date] ||= []).push({ hm, title: e.summary, min })
        }
        const out: typeof gcal = {}
        for (const [date, list] of Object.entries(map)) {
          const s = list.sort((a, b) => a.min - b.min)
          let lastEnd = -1
          out[date] = s.map((ev) => {
            const bad = ev.min >= 0 && ev.min < lastEnd
            if (ev.min >= 0) lastEnd = Math.max(lastEnd, ev.min + 60)
            return { ...ev, bad }
          })
        }
        setGcal(out)
      })
      .catch(() => {})
  }, [])
  const igMonth = monthSessions(state, today)
  const habits = state.config.habits

  return (
    <div className="view">
      <section className="coach">
        <p className="coach-eyebrow">Por qué hoy importa</p>
        <p className="coach-phrase">{phrase}</p>
      </section>

      {/* Agenda de hoy */}
      <section className="agenda">
        <div className="agenda-head">
          <div>
            <h2>
              {DOW[todayPlan.weekday - 1]}{' '}
              {today.toLocaleDateString('es-MX', { day: '2-digit', month: 'long' })}
            </h2>
            <p className="muted">{todayPlan.deliverableLabel}</p>
          </div>
        </div>
        {!todayPlan.isWeekend && (
          <div className="checks">
            <button
              className={`check ${chk.produccion ? 'on' : ''}`}
              onClick={() => onToggle(tk, 'produccion')}
            >
              <span className="cbx">{chk.produccion ? '✓' : ''}</span> Producción 9-12
            </button>
            <button
              className={`check ${chk.deliverable ? 'on' : ''}`}
              onClick={() => onToggle(tk, 'deliverable')}
            >
              <span className="cbx">{chk.deliverable ? '✓' : ''}</span> Deliverable
            </button>
          </div>
        )}
        <p className="checks-label">Hábitos</p>
        <div className="checks">
          {habits.map((h) => {
            const on = habitDone(state, tk, h.id)
            const st = habitStreak(state, h.id)
            return (
              <button
                key={h.id}
                className={`check ${on ? 'on' : ''}`}
                onClick={() => onToggleHabit(tk, h.id)}
              >
                <span className="cbx">{on ? '✓' : ''}</span> {h.emoji} {h.name}
                {st > 1 && <span className="hstreak">🔥{st}</span>}
              </button>
            )
          })}
        </div>
        {todayPlan.isWeekend && (
          <p className="muted small">Fin de semana · familia y buffer.</p>
        )}
        {todayPlan.sessionType && (
          <p className="muted small">
            Hoy es batch {todayPlan.sessionType.toUpperCase()}. Registra la filmación en la
            pestaña <b>📸 Instagram</b> (eso llena el banco).
          </p>
        )}
        {(() => {
          const won = dayScore(state, today).pct >= 1
          return (
            <div className={`stakes-mini ${won ? 'won' : ''}`}>
              {won ? '🎁 ' + state.config.reward : '⚠️ En juego: ' + state.config.punishment}
            </div>
          )
        })()}
      </section>

      {/* Metas de la semana */}
      <Collapsible title="Metas de la semana" storageKey="goals">
      <section className="goals-strip">
        <GoalBar label="Sesiones IG (mes)" value={sessionsDone(state, today)} max={4} />
        <GoalBar label="Reels publicados (mes)" value={postsThisMonth(state, today)} max={40} />
        <GoalBar label="Long-form (sem)" value={deliverablesThisWeek(state, today, [2, 4])} max={2} />
        <GoalBar label="Podcast (sem)" value={deliverablesThisWeek(state, today, [3])} max={1} />
        {habits
          .filter((h) => h.weeklyTarget > 0)
          .map((h) => (
            <GoalBar
              key={h.id}
              label={`${h.emoji} ${h.name} (sem)`}
              value={habitWeekCount(state, h.id, today)}
              max={h.weeklyTarget}
            />
          ))}
        <div className="gbar">
          <div className="gbar-top">
            <span>Banco reels</span>
            <span className={bankCount(state) <= 8 ? 'warn' : ''}>{bankCount(state)}</span>
          </div>
          <div className="prog-bar">
            <div
              className="prog-fill"
              style={{
                width: `${Math.min(100, (bankCount(state) / 40) * 100)}%`,
                background: bankCount(state) <= 8 ? '#f87171' : 'var(--accent)',
              }}
            />
          </div>
        </div>
      </section>
      </Collapsible>
      {bankCount(state) <= 8 && (
        <p className="muted small warn">
          Banco bajo ({bankCount(state)} reels). Agenda tu próxima sesión de batch antes de
          quedarte en cero.
        </p>
      )}

      {/* Grilla del horario */}
      <Collapsible title="Horario" storageKey="week">
        <div className="sched-bar">
          <div className="view-seg">
            {(['dia', '3', 'sem'] as const).map((v) => (
              <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
                {v === 'dia' ? 'Día' : v === '3' ? '3 días' : 'Semana'}
              </button>
            ))}
          </div>
          <div className="sched-nav">
            <button onClick={() => shiftRef(-1)}>‹</button>
            <span>
              {shortDate(dateKey(gridDays[0]))}
              {gridDays.length > 1
                ? ` – ${shortDate(dateKey(gridDays[gridDays.length - 1]))}`
                : ''}
            </span>
            <button onClick={() => shiftRef(1)}>›</button>
          </div>
        </div>
        <div
          className="weekgrid"
          style={{ gridTemplateColumns: `repeat(${gridDays.length}, minmax(160px, 1fr))` }}
        >
          {gridDays.map((d) => {
            const p = dayPlan(d, anchor)
            const k = dateKey(d)
            const c = getDayCheck(state, k)
            const hc = habits.filter((h) => habitDone(state, k, h.id)).length
            const isToday = k === tk
            return (
              <div className={`wcol ${isToday ? 'today' : ''}`} key={k}>
                <div className="wcol-head">
                  <strong>{DOW[p.weekday - 1]}</strong>
                  <span>{d.getDate()}</span>
                </div>
                <div className="wcol-deliv">{p.deliverableLabel}</div>
                <div className="wcol-blocks">
                  {(() => {
                    const toMin = (hhmm: string) => {
                      const [h, mm] = hhmm.split(':').map(Number)
                      return h * 60 + (mm || 0)
                    }
                    const items = [
                      ...p.blocks.map((b) => ({
                        min: toMin(b.from),
                        time: b.from,
                        label: b.label,
                        cls: b.kind,
                        cal: false,
                        bad: false,
                      })),
                      ...(gcal[k] || []).map((e) => ({
                        min: e.min < 0 ? -1 : e.min,
                        time: e.min < 0 ? '' : e.hm,
                        label: e.title,
                        cls: 'gcal',
                        cal: true,
                        bad: !!e.bad,
                      })),
                    ].sort((a, b) => a.min - b.min)
                    const openItem = (it: (typeof items)[number]) => {
                      if (!it.cal && it.cls === 'produccion' && p.sessionType) {
                        const def = SESSION_DEFS[p.sessionType]
                        onEvt({
                          title: `${p.sessionType.toUpperCase()} · ${def.name}`,
                          tag: 'BATCH DE FILMACIÓN',
                          meta: [
                            `${shortDate(k)} · ${it.time}`,
                            `${def.location} · energía ${def.energy}`,
                          ],
                          shotlist: def.shotlist,
                        })
                      } else if (it.cal) {
                        onEvt({
                          title: it.label,
                          tag: 'EVENTO DE TU CALENDARIO',
                          meta: [`${shortDate(k)} · ${it.time || 'todo el día'}`],
                        })
                      } else {
                        onEvt({
                          title: it.label,
                          tag: 'BLOQUE DEL PLAN',
                          meta: [`${shortDate(k)} · ${it.time}`, p.deliverableLabel],
                        })
                      }
                    }
                    return items.map((it, i) => (
                      <div
                        key={i}
                        className={`wblk ${it.cls} ${it.bad ? 'bad' : ''}`}
                        onClick={() => openItem(it)}
                        style={{ cursor: 'pointer' }}
                      >
                        <span className="wblk-t">{it.time || '·'}</span>
                        <span className="wblk-l">
                          {it.cal ? (it.bad ? '⚠ ' : '📌 ') : ''}
                          {it.label}
                        </span>
                      </div>
                    ))
                  })()}
                </div>
                <div className="wcol-state">
                  <span className={`dot ${c.produccion ? 'on' : ''}`} title="Producción">
                    P
                  </span>
                  <span className={`dot ${c.deliverable ? 'on' : ''}`} title="Deliverable">
                    D
                  </span>
                  <span
                    className={`dot ${hc > 0 ? 'on' : ''}`}
                    title={`${hc} hábitos`}
                  >
                    {hc || 'H'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
        <p className="muted small">Sáb y Dom: familia y buffer para lo que se haya atrasado.</p>
      </Collapsible>

      {/* Mes: batches */}
      <Collapsible title={`Batches de ${fullMonthLabel(today)}`} storageKey="batches">
        <div className="month-batches">
          {igMonth.map((s) => {
            const def = SESSION_DEFS[s.type]
            return (
              <div
                key={s.type}
                className={`mb ${s.completedDate ? 'done' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() =>
                  onEvt({
                    title: `${s.type.toUpperCase()} · ${def.name}`,
                    tag: 'BATCH DE FILMACIÓN',
                    meta: [
                      s.completedDate
                        ? `✓ Filmado ${shortDate(s.completedDate)} · ${s.bankedVideos} videos al banco`
                        : `Programado lunes ${shortDate(s.scheduledDate)}`,
                      `${def.location} · energía ${def.energy} · meta ${def.targetVideos} videos`,
                    ],
                    shotlist: def.shotlist,
                  })
                }
              >
                <strong>{s.type.toUpperCase()}</strong>
                <span>{def.name}</span>
                <small>
                  {s.completedDate
                    ? `✓ ${shortDate(s.completedDate)} · +${s.bankedVideos}`
                    : `lun ${shortDate(s.scheduledDate)}`}
                </small>
              </div>
            )
          })}
        </div>
      </Collapsible>
    </div>
  )
}

/* ================= INSTAGRAM ================= */
const STATUS_LABEL: Record<string, string> = {
  done: 'Hecha',
  today: 'HOY',
  overdue: 'Atrasada',
  scheduled: 'Programada',
}

function Instagram({
  state,
  onFilm,
  onUndo,
  onPost,
}: {
  state: AppState
  onFilm: (s: FilmingSession, banked: number) => void
  onUndo: (s: FilmingSession) => void
  onPost: (p: IGPost) => void
}) {
  const today = new Date()
  const [ref, setRef] = useState(new Date(today.getFullYear(), today.getMonth(), 15))
  const phrase = useMemo(() => coachPhraseFor(today), [today])
  const sessions = monthSessions(state, ref)
  const done = sessions.filter((s) => s.completedDate).length
  const bank = bankCount(state)
  const wkTofu = postsThisWeek(state, today, 'tofu')
  const wkMofu = postsThisWeek(state, today, 'mofu')
  const [posting, setPosting] = useState(false)
  const [filmId, setFilmId] = useState<string | null>(null)

  return (
    <div className="view">
      <section className="coach">
        <p className="coach-eyebrow">Por qué hoy importa</p>
        <p className="coach-phrase">{phrase}</p>
      </section>

      <div className="ig-top">
        <div className="ig-metric">
          <strong className={done >= 4 ? 'gold' : ''}>{done}/4</strong>
          <span>sesiones del mes</span>
        </div>
        <div className="ig-metric">
          <strong>{bank}</strong>
          <span>videos en el banco</span>
        </div>
        <div className="ig-metric">
          <strong>{postsThisMonth(state, today)}</strong>
          <span>posts este mes</span>
        </div>
      </div>

      <section>
        <div className="cal-head">
          <button onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() - 1, 15))}>‹</button>
          <h2>Sesiones · {fullMonthLabel(ref)}</h2>
          <button onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() + 1, 15))}>›</button>
        </div>
        <div className="sessions">
          {sessions.map((s) => {
            const def = SESSION_DEFS[s.type]
            const st = sessionStatus(s)
            return (
              <div className={`session ${st}`} key={s.type}>
                <div className="sess-main">
                  <div className="sess-name">
                    <strong>
                      {s.type.toUpperCase()} · {def.name}
                    </strong>
                    <span className={`sess-badge ${st}`}>
                      {STATUS_LABEL[st]}
                      {st === 'done'
                        ? ` ${shortDate(s.completedDate!)}`
                        : ` ${shortDate(s.scheduledDate)}`}
                    </span>
                  </div>
                  <p className="sess-meta">
                    {def.location} · energía {def.energy} · meta {def.targetVideos} videos
                  </p>
                  <p className="sess-shot">
                    {def.shotlist.map((x) => `${x.count}× ${x.format}`).join('  ·  ')}
                  </p>
                </div>
                <div className="sess-action">
                  {s.completedDate ? (
                    <>
                      <span className="sess-banked">+{s.bankedVideos} al banco</span>
                      <button className="ghost" onClick={() => onUndo(s)}>
                        Deshacer
                      </button>
                    </>
                  ) : filmId === s.id ? (
                    <FilmForm
                      defaultN={def.targetVideos}
                      onCancel={() => setFilmId(null)}
                      onConfirm={(n) => {
                        onFilm(s, n)
                        setFilmId(null)
                      }}
                    />
                  ) : (
                    <button className="primary" onClick={() => setFilmId(s.id)}>
                      Registrar filmación
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <p className="muted small">
          Si no filmas el día programado queda <b>Atrasada</b> pero la completas otro día y
          sigue contando para las 4 del mes.
        </p>
      </section>

      <section className="posting">
        <div className="cal-head">
          <h2>Posteo de la semana</h2>
          <button className="primary" onClick={() => setPosting(true)}>
            + Post publicado
          </button>
        </div>
        <div className="cadence">
          <Cad label="ToFu" value={wkTofu} max={state.config.posting.tofuPerWeek} />
          <Cad label="MoFu" value={wkMofu} max={state.config.posting.mofuPerWeek} />
        </div>
        {bank <= 0 && (
          <p className="muted small warn">
            Banco vacío. Toca filmar una sesión antes de seguir posteando.
          </p>
        )}
        {posting && (
          <PostForm
            onCancel={() => setPosting(false)}
            onSave={(p) => {
              onPost(p)
              setPosting(false)
            }}
          />
        )}
      </section>
    </div>
  )
}

function FilmForm({
  defaultN,
  onConfirm,
  onCancel,
}: {
  defaultN: number
  onConfirm: (n: number) => void
  onCancel: () => void
}) {
  const [n, setN] = useState(String(defaultN))
  return (
    <div className="film-form">
      <label>
        Videos filmados
        <input
          autoFocus
          type="number"
          min={0}
          value={n}
          onChange={(e) => setN(e.target.value)}
        />
      </label>
      <button className="primary" onClick={() => onConfirm(Math.max(0, parseInt(n || '0', 10) || 0))}>
        Confirmar
      </button>
      <button className="ghost" onClick={onCancel}>
        ✕
      </button>
    </div>
  )
}

function Cad({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.min(100, (value / max) * 100)
  const done = max > 0 && value >= max
  return (
    <div className="cad">
      <div className="cad-top">
        <span>{label}</span>
        <span>
          {value}/{max} {done && '🔥'}
        </span>
      </div>
      <div className="prog-bar">
        <div className="prog-fill" style={{ width: `${pct}%`, background: done ? 'var(--gold)' : 'var(--accent)' }} />
      </div>
    </div>
  )
}

function PostForm({ onSave, onCancel }: { onSave: (p: IGPost) => void; onCancel: () => void }) {
  const [formatId, setFormatId] = useState(FORMATS[0].id)
  const fmt = formatById(formatId)!
  const [funnel, setFunnel] = useState<Funnel>(fmt.funnel)
  const [title, setTitle] = useState('')
  return (
    <div className="editor">
      <select
        className="ed-input"
        value={formatId}
        onChange={(e) => {
          setFormatId(e.target.value)
          const f = formatById(e.target.value)
          if (f) setFunnel(f.funnel)
        }}
      >
        <optgroup label="Zona 1 · film from hook">
          {FORMATS.filter((f) => f.zone === 1).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Zona 2 · script primero">
          {FORMATS.filter((f) => f.zone === 2).map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </optgroup>
      </select>
      <div className="ed-channels">
        {(['tofu', 'mofu'] as Funnel[]).map((fn) => (
          <button
            key={fn}
            type="button"
            className={funnel === fn ? 'active' : ''}
            onClick={() => setFunnel(fn)}
            style={funnel === fn ? { background: 'var(--accent)', color: '#14101f' } : undefined}
          >
            {fn.toUpperCase()}
          </button>
        ))}
      </div>
      <input
        className="ed-input"
        placeholder="Título / gancho (opcional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="ed-actions">
        <button className="ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button
          className="primary"
          onClick={() =>
            onSave({
              id: uid(),
              date: dateKey(new Date()),
              formatId,
              funnel,
              title: title.trim(),
            })
          }
        >
          Registrar
        </button>
      </div>
    </div>
  )
}

/* ================= TABLERO (YT / Podcast) ================= */
function Tablero({
  state,
  onUpsert,
  onMove,
  onRemove,
}: {
  state: AppState
  onUpsert: (c: Card) => void
  onMove: (id: string, s: StageId) => void
  onRemove: (id: string) => void
}) {
  const today = new Date()
  const [filter, setFilter] = useState<'all' | ChannelId>('all')
  const [adding, setAdding] = useState(false)
  const [drag, setDrag] = useState<string | null>(null)
  const visible = state.cards.filter((c) => filter === 'all' || c.channel === filter)

  return (
    <div className="view">
      <div className="board-controls">
        <div className="filters">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            Todos
          </button>
          {state.config.order.map((ch) => (
            <button
              key={ch}
              className={filter === ch ? 'active' : ''}
              onClick={() => setFilter(ch)}
            >
              {state.config.channels[ch].emoji} {state.config.channels[ch].name}
            </button>
          ))}
        </div>
      </div>

      <div className="pace-strip">
        {(filter === 'all' ? state.config.order : [filter]).map((ch) => {
          const g = state.config.goals[ch]
          const { done, projected, onPaceTarget } = paceFor(state, ch, today)
          const behind = done < onPaceTarget
          const pct = g.monthly > 0 ? Math.min(100, (done / g.monthly) * 100) : 0
          return (
            <div className="pace" key={ch}>
              <div className="pace-top">
                <strong>
                  {state.config.channels[ch].emoji} {state.config.channels[ch].name}
                </strong>
                <span>
                  {done}/{g.monthly} mes
                </span>
              </div>
              <div className="prog-bar">
                <div
                  className="prog-fill"
                  style={{ width: `${pct}%`, background: done >= g.monthly ? 'var(--gold)' : 'var(--accent)' }}
                />
                {g.monthly > 0 && (
                  <span
                    className="pace-marker"
                    style={{ left: `${Math.min(100, (onPaceTarget / g.monthly) * 100)}%` }}
                  />
                )}
              </div>
              <small className={behind ? 'warn' : 'ok'}>
                {done >= g.monthly
                  ? '✓ meta del mes cumplida'
                  : `al ritmo llegas a ${projected} · ${
                      behind ? `te faltan ${onPaceTarget - done} para ir a tiempo` : 'vas a tiempo'
                    }`}
              </small>
            </div>
          )
        })}
      </div>

      <div className="board">
        {STAGES.map((st) => {
          const cards = visible.filter((c) => c.stage === st.id)
          return (
            <div
              key={st.id}
              className={`column ${drag ? 'droppable' : ''}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag) onMove(drag, st.id)
                setDrag(null)
              }}
            >
              <div className="col-head">
                <span>{st.label}</span>
                <small>{cards.length}</small>
              </div>
              <div className="col-body">
                {st.id === 'ideacion' &&
                  (adding ? (
                    <CardEditor
                      state={state}
                      defaultChannel={filter === 'all' ? state.config.order[0] : filter}
                      onCancel={() => setAdding(false)}
                      onSave={(c) => {
                        onUpsert(c)
                        setAdding(false)
                      }}
                    />
                  ) : (
                    <button className="add-in-col" onClick={() => setAdding(true)}>
                      + Nueva idea
                    </button>
                  ))}
                {cards.length === 0 && st.id !== 'ideacion' && (
                  <p className="col-empty">—</p>
                )}
                {cards.map((c) => (
                  <KanbanCard
                    key={c.id}
                    card={c}
                    state={state}
                    onDragStart={() => setDrag(c.id)}
                    onDragEnd={() => setDrag(null)}
                    onMove={onMove}
                    onUpsert={onUpsert}
                    onRemove={onRemove}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function KanbanCard({
  card,
  state,
  onDragStart,
  onDragEnd,
  onMove,
  onUpsert,
  onRemove,
}: {
  card: Card
  state: AppState
  onDragStart: () => void
  onDragEnd: () => void
  onMove: (id: string, s: StageId) => void
  onUpsert: (c: Card) => void
  onRemove: (id: string) => void
}) {
  const [edit, setEdit] = useState(false)
  const ch = state.config.channels[card.channel]
  const idx = STAGES.findIndex((s) => s.id === card.stage)
  if (edit)
    return (
      <CardEditor
        state={state}
        card={card}
        defaultChannel={card.channel}
        onCancel={() => setEdit(false)}
        onSave={(c) => {
          onUpsert(c)
          setEdit(false)
        }}
        onDelete={() => {
          if (window.confirm('¿Borrar esta card?')) onRemove(card.id)
        }}
      />
    )
  return (
    <div
      className="card"
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      style={{ borderLeftColor: ch.color }}
    >
      <div className="card-top">
        <span className="chip" style={{ background: ch.color }}>
          {ch.emoji} {ch.name}
        </span>
        <button className="card-edit" onClick={() => setEdit(true)}>
          ✎
        </button>
      </div>
      <p className="card-title">{card.title}</p>
      {card.notes && <p className="card-notes">{card.notes}</p>}
      <div className="card-links">
        {card.driveUrl && (
          <a className="card-drive" href={card.driveUrl} target="_blank" rel="noreferrer">
            📁 Drive
          </a>
        )}
        {card.refUrl && (
          <a className="card-drive" href={card.refUrl} target="_blank" rel="noreferrer">
            🎬 Referencia
          </a>
        )}
      </div>
      <div className="card-move">
        <button disabled={idx === 0} onClick={() => onMove(card.id, STAGES[idx - 1].id)}>
          ‹
        </button>
        <button
          disabled={idx === STAGES.length - 1}
          onClick={() => onMove(card.id, STAGES[idx + 1].id)}
        >
          {idx === STAGES.length - 2 ? 'Publicar ›' : '›'}
        </button>
      </div>
    </div>
  )
}

function CardEditor({
  state,
  card,
  defaultChannel,
  onSave,
  onCancel,
  onDelete,
}: {
  state: AppState
  card?: Card
  defaultChannel: ChannelId
  onSave: (c: Card) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const [title, setTitle] = useState(card?.title ?? '')
  const [channel, setChannel] = useState<ChannelId>(card?.channel ?? defaultChannel)
  const [driveUrl, setDriveUrl] = useState(card?.driveUrl ?? '')
  const [refUrl, setRefUrl] = useState(card?.refUrl ?? '')
  const [notes, setNotes] = useState(card?.notes ?? '')
  const save = () => {
    if (!title.trim()) return
    const now = new Date().toISOString()
    onSave({
      id: card?.id ?? uid(),
      channel,
      stage: card?.stage ?? 'ideacion',
      title: title.trim(),
      notes: notes.trim(),
      driveUrl: driveUrl.trim(),
      refUrl: refUrl.trim(),
      createdAt: card?.createdAt ?? now,
      updatedAt: now,
      publishedAt: card?.publishedAt ?? null,
      history: card?.history ?? [{ stage: 'ideacion', at: now }],
    })
  }
  return (
    <div className="editor">
      <input
        autoFocus
        className="ed-title"
        placeholder="Título de la pieza / idea"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && save()}
      />
      <div className="ed-channels">
        {state.config.order.map((ch) => (
          <button
            key={ch}
            type="button"
            className={channel === ch ? 'active' : ''}
            onClick={() => setChannel(ch)}
            style={channel === ch ? { background: state.config.channels[ch].color } : undefined}
          >
            {state.config.channels[ch].emoji} {state.config.channels[ch].name}
          </button>
        ))}
      </div>
      <input
        className="ed-input"
        placeholder="Link de Google Drive (opcional)"
        value={driveUrl}
        onChange={(e) => setDriveUrl(e.target.value)}
      />
      <input
        className="ed-input"
        placeholder="Link de videos de referencia (opcional)"
        value={refUrl}
        onChange={(e) => setRefUrl(e.target.value)}
      />
      <textarea
        className="ed-input"
        placeholder="Notas (gancho, ángulo, guion...)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
      />
      <div className="ed-actions">
        {onDelete && (
          <button className="ghost danger" onClick={onDelete}>
            Borrar
          </button>
        )}
        <button className="ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button className="primary" onClick={save}>
          Guardar
        </button>
      </div>
    </div>
  )
}

/* ================= ACTIVIDAD ================= */
function Actividad({
  state,
  onToggleHabit,
}: {
  state: AppState
  onToggleHabit: (key: string, habitId: string) => void
}) {
  const activity = useMemo(() => activityByDay(state), [state])
  const weeks = useMemo(() => heatmapWeeks(activity), [activity])
  const st = streak(activity)
  const today = new Date()
  const pctToday = dayScore(state, today).pct
  const pctWeek = rangeCompletion(state, weekDates(today).filter((d) => d <= today))
  const pctMonth = rangeCompletion(
    state,
    monthDates(today).filter((d) => d <= today)
  )
  const trend = useMemo(
    () =>
      lastNDays(30).map((d) => ({
        label: String(d.getDate()),
        pct: dayScore(state, d).pct,
      })),
    [state]
  )
  const rollup = useMemo(() => monthlyRollup(state, 6), [state])
  const dayDone = pctToday >= 1
  const monthMarks: { col: number; label: string }[] = []
  let lastM = -1
  weeks.forEach((col, i) => {
    const m = col[0].date.getMonth()
    if (m !== lastM) {
      monthMarks.push({ col: i, label: monthLabel(col[0].date) })
      lastM = m
    }
  })
  const pctTag = (p: number) => `${Math.round(p * 100)}%`
  return (
    <div className="view">
      <div className="stat-row">
        <div className="stat">
          <strong>{st}</strong>
          <span>días de racha</span>
        </div>
        <div className="stat">
          <strong className={dayDone ? 'gold' : ''}>{pctTag(pctToday)}</strong>
          <span>cumplimiento hoy</span>
        </div>
        <div className="stat">
          <strong>{pctTag(pctWeek)}</strong>
          <span>semana</span>
        </div>
        <div className="stat">
          <strong>{pctTag(pctMonth)}</strong>
          <span>mes</span>
        </div>
      </div>

      <Collapsible title="Cumplimiento · últimos 30 días" storageKey="trend">
        <Trend points={trend} />
      </Collapsible>

      <Collapsible title="Hábitos · esta semana" storageKey="habits-week">
        <div className="habit-grid">
          {state.config.habits.map((h) => {
            const days = weekDates(today)
            const series = habitWeekSeries(state, h.id, 8)
            return (
              <div className="habit-card" key={h.id}>
                <div className="habit-card-top">
                  <strong>
                    {h.emoji} {h.name}
                  </strong>
                  <span className="hstreak">🔥{habitStreak(state, h.id)}</span>
                </div>
                <div className="habit-week">
                  {days.map((d) => {
                    const k = dateKey(d)
                    const on = habitDone(state, k, h.id)
                    const future = d > today
                    return (
                      <button
                        key={k}
                        className={`hd ${on ? 'on' : ''}`}
                        disabled={future}
                        title={`${h.name} · ${k}`}
                        onClick={() => onToggleHabit(k, h.id)}
                      >
                        {DOW[(d.getDay() + 6) % 7][0]}
                      </button>
                    )
                  })}
                </div>
                <div className="habit-foot">
                  <Sparkline values={series} />
                  <small className="muted">
                    {habitWeekCount(state, h.id, today)}/{h.weeklyTarget || 7} · 8 sem
                  </small>
                </div>
              </div>
            )
          })}
        </div>
      </Collapsible>

      <Collapsible title="Mes a mes" storageKey="rollup">
        <Bars rows={rollup.map((r) => ({ label: r.label, pct: r.pct }))} />
        <div className="rollup">
          <div className="rollup-row rollup-head">
            <span>Mes</span>
            <span>Cumpl.</span>
            <span>Sesiones</span>
            <span>Reels</span>
            <span>LF</span>
            <span>Pod</span>
          </div>
          {rollup.map((r) => (
            <div className="rollup-row" key={r.label}>
              <span>{r.label}</span>
              <span>{pctTag(r.pct)}</span>
              <span>{r.sessions}/4</span>
              <span>{r.reels}</span>
              <span>{r.lf}</span>
              <span>{r.pod}</span>
            </div>
          ))}
        </div>
      </Collapsible>

      <Collapsible title="Actividad (heatmap)" storageKey="heatmap">
        <div className="heat-wrap-inner">
        <div className="heat-scroll">
          <div className="heat-months" style={{ gridTemplateColumns: `repeat(${weeks.length}, 14px)` }}>
            {monthMarks.map((mm) => (
              <span key={mm.col} style={{ gridColumnStart: mm.col + 1 }}>
                {mm.label}
              </span>
            ))}
          </div>
          <div className="heat-body">
            <div className="heat-dow">
              <span>Lun</span>
              <span>Mié</span>
              <span>Vie</span>
              <span>Dom</span>
            </div>
            <div className="heat-grid">
              {weeks.map((col, i) => (
                <div className="heat-col" key={i}>
                  {col.map((cell, j) => (
                    <div
                      key={j}
                      className={cell.level < 0 ? 'hm future' : `hm hm${cell.level}`}
                      title={
                        cell.level < 0
                          ? ''
                          : `${dateKey(cell.date)}: ${cell.count} ${
                              cell.count === 1 ? 'movimiento' : 'movimientos'
                            }`
                      }
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="heat-legend">
          <span>Menos</span>
          <i className="hm hm0" />
          <i className="hm hm1" />
          <i className="hm hm2" />
          <i className="hm hm3" />
          <i className="hm hm4" />
          <span>Más</span>
        </div>
        <p className="muted small">
          Cada cuadrito es un día. Filmar una sesión prende el día fuerte. No rompas la racha.
        </p>
        </div>
      </Collapsible>

      <Collapsible title="Cerca de la meta" storageKey="rings">
        <div className="rings-row">
          <div className="ring-card">
            <Ring
              value={sessionsDone(state, today)}
              max={4}
              label={`${sessionsDone(state, today)}/4`}
              sub="Sesiones IG"
            />
            <small className="muted">
              {sessionsDone(state, today) >= 4 ? '✓ mes cubierto' : 'filma para cubrir el mes'}
            </small>
          </div>
          {state.config.order.map((ch) => {
            const g = state.config.goals[ch]
            const mo = publishedThisMonth(state.cards, ch, today)
            const { projected } = paceFor(state, ch, today)
            return (
              <div className="ring-card" key={ch}>
                <Ring value={mo} max={g.monthly} label={`${mo}/${g.monthly}`} sub={state.config.channels[ch].name} />
                <small className="muted">
                  {mo >= g.monthly ? '✓ cumplida' : `proyección: ${projected}`}
                </small>
              </div>
            )
          })}
        </div>
      </Collapsible>
    </div>
  )
}

/* ================= ASISTENTE (conflictos) ================= */
function AsistentePanel({
  state,
  setState,
}: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState | null>>
}) {
  type Conf = {
    date: string
    block: 'prod' | 'gym' | 'overlap'
    blockLabel: string
    conflictWith: { summary: string; start: string; end: string }[]
    suggestion: {
      kind: 'shift' | 'move'
      block: 'prod' | 'gym' | 'overlap'
      newStart?: string
      newEnd?: string
      text: string
    }
  }
  const [data, setData] = useState<{
    connected?: boolean
    generatedAt?: string | null
    conflicts?: Conf[]
  } | null>(null)
  const [resolved, setResolved] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  const load = (run = false) => {
    setBusy(true)
    fetch('/api/gcal/review' + (run ? '?run=1' : ''))
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ connected: false, conflicts: [] }))
      .finally(() => setBusy(false))
  }
  useEffect(() => {
    load()
  }, [])

  if (!data || data.connected === false) return null
  const conflicts = (data.conflicts || []).filter(
    (c) => !resolved.has(c.date + c.block)
  )

  const resync = (st: AppState) =>
    fetch('/api/gcal/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events: googleEvents(st, 4), timeZone: 'America/Mexico_City' }),
    }).catch(() => {})

  const applyShift = (c: Conf) => {
    if (c.suggestion.kind !== 'shift') return
    const prev = state.blockOverrides[c.date] || {}
    const ov =
      c.block === 'prod'
        ? { ...prev, prodStart: c.suggestion.newStart, prodEnd: c.suggestion.newEnd }
        : { ...prev, gymStart: c.suggestion.newStart, gymEnd: c.suggestion.newEnd }
    const next = { ...state, blockOverrides: { ...state.blockOverrides, [c.date]: ov } }
    setState(next)
    setResolved((s) => new Set(s).add(c.date + c.block))
    resync(next)
  }

  return (
    <Collapsible
      title={`Asistente${conflicts.length ? ` · ${conflicts.length} conflicto(s)` : ' · todo en orden'}`}
      storageKey="asistente"
    >
      <div className="asist">
        <div className="asist-top">
          <span className="muted small">
            {data.generatedAt
              ? `Última revisión: ${new Date(data.generatedAt).toLocaleString('es-MX', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Sin revisar aún'}
          </span>
          <button className="ghost" onClick={() => load(true)} disabled={busy}>
            {busy ? 'Revisando…' : 'Revisar ahora'}
          </button>
        </div>
        {conflicts.length === 0 ? (
          <p className="muted">Tu calendario no choca con tus bloques. Vas limpio. 🟢</p>
        ) : (
          conflicts.map((c) => (
            <div className="conf" key={c.date + c.block}>
              <div className="conf-head">
                <strong>
                  {new Date(c.date + 'T12:00').toLocaleDateString('es-MX', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  })}{' '}
                  · {c.blockLabel}
                </strong>
                <span className="conf-bad">choca</span>
              </div>
              <p className="conf-with">
                {c.conflictWith
                  .map((e) => `${e.summary} (${e.start}–${e.end})`)
                  .join(' · ')}
              </p>
              <p className="conf-sug">💡 {c.suggestion.text}</p>
              <div className="conf-actions">
                {c.suggestion.kind === 'shift' && (
                  <button className="primary" onClick={() => applyShift(c)}>
                    Aplicar y re-sincronizar
                  </button>
                )}
                <button
                  className="ghost"
                  onClick={() => setResolved((s) => new Set(s).add(c.date + c.block))}
                >
                  Entendido
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Collapsible>
  )
}

/* ================= TAB CALENDARIO ================= */
type CalEv = {
  id: string
  summary: string
  allDay: boolean
  start: string
  end: string
  mine: boolean
  location?: string
  description?: string
  htmlLink?: string
}
function CalendarTab({ onEvt }: { onEvt: (d: EvtDetail) => void }) {
  const today = new Date()
  const [ref, setRef] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [data, setData] = useState<{ connected?: boolean; events?: CalEv[] } | null>(null)
  const [busy, setBusy] = useState(true)
  const [sel, setSel] = useState(dateKey(today))

  const load = (r: Date) => {
    setBusy(true)
    const from = new Date(r.getFullYear(), r.getMonth(), 1).toISOString()
    const to = new Date(r.getFullYear(), r.getMonth() + 1, 1).toISOString()
    fetch(`/api/gcal/events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then((x) => x.json())
      .then(setData)
      .catch(() => setData({ connected: false, events: [] }))
      .finally(() => setBusy(false))
  }
  useEffect(() => load(ref), [ref])

  // Eventos por fecha local (igual que el resto de la app)
  const byDay: Record<string, CalEv[]> = {}
  for (const e of data?.events || []) {
    const k = e.allDay ? String(e.start).slice(0, 10) : dateKey(new Date(e.start))
    ;(byDay[k] ||= []).push(e)
  }
  const hm = (e: CalEv) =>
    e.allDay
      ? 'Todo el día'
      : new Date(e.start).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })

  // Matriz del mes (lunes primero)
  const y = ref.getFullYear()
  const m = ref.getMonth()
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7
  const dim = new Date(y, m + 1, 0).getDate()
  const cells: (Date | null)[] = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= dim; d++) cells.push(new Date(y, m, d))
  while (cells.length % 7) cells.push(null)

  const selEvents = (byDay[sel] || [])
    .slice()
    .sort((a, b) => (a.allDay ? -1 : 0) - (b.allDay ? -1 : 0) || a.start.localeCompare(b.start))
  const selLabel = (() => {
    const [yy, mm, dd] = sel.split('-').map(Number)
    return new Date(yy, mm - 1, dd).toLocaleDateString('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
  })()

  return (
    <div className="view">
      <div className="sched-bar">
        <h2 style={{ textTransform: 'capitalize' }}>{fullMonthLabel(ref)}</h2>
        <div className="sched-nav">
          <button onClick={() => setRef(new Date(y, m - 1, 1))}>‹</button>
          <button onClick={() => setRef(new Date(today.getFullYear(), today.getMonth(), 1))}>
            Hoy
          </button>
          <button onClick={() => setRef(new Date(y, m + 1, 1))}>›</button>
        </div>
      </div>

      {!busy && data?.connected === false && (
        <p className="muted">
          No hay Google Calendar conectado. Ve a <b>Metas → Google Calendar → Conectar</b>.
        </p>
      )}

      <div className="mcal">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
          <div key={i} className="mcal-dow">
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="mcal-cell empty" />
          const k = dateKey(d)
          const evs = byDay[k] || []
          const sorted = evs
            .slice()
            .sort(
              (a, b) =>
                (a.allDay ? 0 : 1) - (b.allDay ? 0 : 1) || a.start.localeCompare(b.start)
            )
          return (
            <div
              key={i}
              className={`mcal-cell ${k === sel ? 'sel' : ''} ${
                k === dateKey(today) ? 'today' : ''
              }`}
              onClick={() => setSel(k)}
            >
              <span className="mcal-n">{d.getDate()}</span>
              <div className="mcal-evts">
                {sorted.slice(0, 3).map((e) => (
                  <span
                    key={e.id}
                    className={`mcal-evt ${e.mine ? 'mine' : ''}`}
                    title={e.summary}
                  >
                    {!e.allDay && (
                      <b>
                        {new Date(e.start).toLocaleTimeString('es-MX', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                      </b>
                    )}
                    {e.summary}
                  </span>
                ))}
                {sorted.length > 3 && (
                  <span className="mcal-more">+{sorted.length - 3} más</span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <section className="card-block">
        <h3 style={{ textTransform: 'capitalize' }}>
          {selLabel} {busy && <span className="muted">· cargando…</span>}
        </h3>
        <div className="agenda-list">
          {selEvents.length === 0 && <p className="muted">Sin eventos este día.</p>}
          {selEvents.map((e) => {
            const open = () => {
              const m = e.summary.match(/BATCH\s+(S\d[AB]?)/i)
              const st = m ? (m[1].toLowerCase() as keyof typeof SESSION_DEFS) : null
              if (st && SESSION_DEFS[st]) {
                const def = SESSION_DEFS[st]
                onEvt({
                  title: `${st.toUpperCase()} · ${def.name}`,
                  tag: 'BATCH DE FILMACIÓN',
                  meta: [
                    `${selLabel} · ${hm(e)}`,
                    `${def.location} · energía ${def.energy} · meta ${def.targetVideos} videos`,
                  ],
                  shotlist: def.shotlist,
                })
              } else {
                onEvt({
                  title: e.summary,
                  tag: e.mine ? 'BLOQUE ELITE TRACKER' : 'EVENTO DE TU CALENDARIO',
                  meta: [
                    `${selLabel} · ${hm(e)}`,
                    ...(e.location ? [`📍 ${e.location}`] : []),
                  ],
                  desc: e.description || undefined,
                  link: e.htmlLink || undefined,
                })
              }
            }
            return (
              <div
                className={`ag-ev ${e.mine ? 'mine' : ''}`}
                key={e.id}
                onClick={open}
                style={{ cursor: 'pointer' }}
              >
                <span className="ag-time">{hm(e)}</span>
                <span className="ag-title">
                  {e.mine ? '✦ ' : ''}
                  {e.summary}
                </span>
              </div>
            )
          })}
        </div>
      </section>
      <p className="muted small">
        ✦ = bloque creado por Elite Tracker. Toca cualquier día para ver sus eventos.
      </p>
    </div>
  )
}

/* ================= GOOGLE CALENDAR ================= */
function GCalSection({ state }: { state: AppState }) {
  const [status, setStatus] = useState<'loading' | 'on' | 'off'>('loading')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('gcal')
    if (q === 'connected') setMsg('✅ Google Calendar conectado.')
    if (q === 'error') setMsg('❌ No se pudo conectar. Intenta de nuevo.')
    if (q) history.replaceState(null, '', location.pathname)
    fetch('/api/gcal/status')
      .then((r) => r.json())
      .then((j) => setStatus(j.connected ? 'on' : 'off'))
      .catch(() => setStatus('off'))
  }, [])

  const sync = async () => {
    setBusy(true)
    setMsg('Sincronizando…')
    try {
      const events = googleEvents(state, 4)
      const r = await fetch('/api/gcal/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ events, timeZone: 'America/Mexico_City' }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || 'fallo')
      setMsg(
        `✅ Calendario actualizado · ${j.created} nuevos, ${j.updated} actualizados, ${j.deleted} quitados.`
      )
    } catch (e) {
      setMsg('❌ Error al sincronizar: ' + (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    await fetch('/api/gcal/status', { method: 'DELETE' })
    setStatus('off')
    setMsg('Desconectado.')
  }

  return (
    <section className="metas">
      <h2>Google Calendar</h2>
      <p className="muted">
        Empuja tu bloque de producción (9-12), gym (12:30-14:00) y las sesiones de batch
        a tu Google Calendar. Se agregan y se quitan según el tracker (próximas 4 semanas).
      </p>
      <div className="meta-row" style={{ gap: 12 }}>
        {status === 'loading' && <span className="muted">Verificando…</span>}
        {status === 'off' && (
          <button className="primary" onClick={() => (location.href = '/api/gcal/auth')}>
            Conectar Google Calendar
          </button>
        )}
        {status === 'on' && (
          <>
            <button className="primary" onClick={sync} disabled={busy}>
              {busy ? 'Sincronizando…' : 'Sincronizar ahora'}
            </button>
            <button className="ghost" onClick={disconnect}>
              Desconectar
            </button>
          </>
        )}
      </div>
      {msg && (
        <p className="muted small" style={{ marginTop: 10 }}>
          {msg}
        </p>
      )}
    </section>
  )
}

/* ================= METAS ================= */
function Metas({
  state,
  setState,
}: {
  state: AppState
  setState: React.Dispatch<React.SetStateAction<AppState | null>>
}) {
  const today = new Date()
  const updGoal = (ch: ChannelId, field: 'name' | 'monthly' | 'weekly', value: string) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      if (field === 'name') config.channels[ch].name = value
      else config.goals[ch][field] = Math.max(0, parseInt(value || '0', 10) || 0)
      return { ...s, config }
    })
  const shiftAnchor = (weeks: number) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      const d = parseKey(config.rotationAnchor)
      d.setDate(d.getDate() + weeks * 7)
      config.rotationAnchor = dateKey(d)
      return { ...s, config }
    })
  const updHabit = (id: string, field: 'name' | 'emoji' | 'weeklyTarget', value: string) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      const h = config.habits.find((x) => x.id === id)
      if (!h) return s
      if (field === 'weeklyTarget') h.weeklyTarget = Math.max(0, Math.min(7, parseInt(value || '0', 10) || 0))
      else h[field] = value
      return { ...s, config }
    })
  const addHabit = () =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      config.habits.push({ id: uid(), name: 'Nuevo hábito', emoji: '✅', weeklyTarget: 7 })
      return { ...s, config }
    })
  const removeHabit = (id: string) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      config.habits = config.habits.filter((h) => h.id !== id)
      return { ...s, config }
    })
  const updStake = (field: 'reward' | 'punishment', value: string) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      config[field] = value
      return { ...s, config }
    })
  const updPosting = (field: 'tofuPerWeek' | 'mofuPerWeek', value: string) =>
    setState((s) => {
      if (!s) return s
      const config = structuredClone(s.config)
      config.posting[field] = Math.max(0, parseInt(value || '0', 10) || 0)
      return { ...s, config }
    })

  return (
    <div className="view">
      <section className="metas">
        <h2>Hábitos diarios</h2>
        <p className="muted">Binarios. Meta semanal 0 = solo racha, sin meta.</p>
        {state.config.habits.map((h) => (
          <div className="meta-row" key={h.id}>
            <input
              className="meta-name"
              style={{ width: 54, flex: 'none', textAlign: 'center' }}
              value={h.emoji}
              onChange={(e) => updHabit(h.id, 'emoji', e.target.value)}
            />
            <input
              className="meta-name"
              value={h.name}
              onChange={(e) => updHabit(h.id, 'name', e.target.value)}
            />
            <label>
              Meta/sem
              <input
                type="number"
                min={0}
                max={7}
                value={h.weeklyTarget}
                onChange={(e) => updHabit(h.id, 'weeklyTarget', e.target.value)}
              />
            </label>
            <button className="ghost danger" onClick={() => removeHabit(h.id)}>
              ✕
            </button>
          </div>
        ))}
        <button className="ghost" style={{ marginTop: 10 }} onClick={addHabit}>
          + Agregar hábito
        </button>
      </section>

      <section className="metas">
        <h2>Stakes reales</h2>
        <p className="muted">
          Al cerrar el día al 100% se desbloquea la recompensa. Si no, queda el castigo.
        </p>
        <div className="meta-row">
          <div className="meta-emoji">🎁</div>
          <input
            className="meta-name"
            value={state.config.reward}
            onChange={(e) => updStake('reward', e.target.value)}
            placeholder="Recompensa al 100%"
          />
        </div>
        <div className="meta-row">
          <div className="meta-emoji">⚠️</div>
          <input
            className="meta-name"
            value={state.config.punishment}
            onChange={(e) => updStake('punishment', e.target.value)}
            placeholder="Castigo si no cierras el día"
          />
        </div>
      </section>

      <section className="metas">
        <h2>Instagram · rotación de batch</h2>
        <p className="muted">
          Cada lunes corre la siguiente sesión (S1→S2→S3A→S3B→…). Mueve el ancla para
          recorrer toda la rotación.
        </p>
        <div className="meta-row">
          <div className="meta-name" style={{ flex: 1, border: 'none', background: 'transparent', padding: 0 }}>
            <b>S1 corre el lunes {shortDate(state.config.rotationAnchor)}</b>
            <div className="muted small" style={{ margin: 0 }}>
              próximas: {(['s1', 's2', 's3a', 's3b'] as const)
                .map((t) => `${t.toUpperCase()} ${shortDate(scheduledDateFor(state.config, t, today))}`)
                .join(' · ')}
            </div>
          </div>
          <button className="ghost" onClick={() => shiftAnchor(-1)}>
            − 1 sem
          </button>
          <button className="ghost" onClick={() => shiftAnchor(1)}>
            + 1 sem
          </button>
        </div>
        <div className="meta-row">
          <div className="meta-name" style={{ flex: 1, border: 'none', background: 'transparent', padding: 0 }}>
            <b>Cadencia de posteo / semana</b>
          </div>
          <label>
            ToFu
            <input
              type="number"
              min={0}
              value={state.config.posting.tofuPerWeek}
              onChange={(e) => updPosting('tofuPerWeek', e.target.value)}
            />
          </label>
          <label>
            MoFu
            <input
              type="number"
              min={0}
              value={state.config.posting.mofuPerWeek}
              onChange={(e) => updPosting('mofuPerWeek', e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="metas">
        <h2>Canales (kanban)</h2>
        {state.config.order.map((ch) => {
          const c = state.config.channels[ch]
          const g = state.config.goals[ch]
          return (
            <div className="meta-row" key={ch}>
              <div className="meta-emoji">{c.emoji}</div>
              <input className="meta-name" value={c.name} onChange={(e) => updGoal(ch, 'name', e.target.value)} />
              <label>
                Mes
                <input type="number" min={0} value={g.monthly} onChange={(e) => updGoal(ch, 'monthly', e.target.value)} />
              </label>
              <label>
                Semana
                <input type="number" min={0} value={g.weekly} onChange={(e) => updGoal(ch, 'weekly', e.target.value)} />
              </label>
            </div>
          )
        })}
      </section>

      <GCalSection state={state} />

      <section className="danger">
        <button
          onClick={() => {
            if (window.confirm('¿Borrar TODO y empezar de cero? No se puede deshacer.'))
              setState(defaultState())
          }}
        >
          Reset total
        </button>
        <button
          style={{ marginLeft: 10 }}
          onClick={() => {
            localStorage.removeItem('el-motor-trusted')
            location.reload()
          }}
        >
          Olvidar este dispositivo (pedir código de nuevo)
        </button>
      </section>
    </div>
  )
}
