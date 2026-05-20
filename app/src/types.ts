/* ===== Canales kanban (Instagram / YouTube / Podcast) ===== */
export type ChannelId = 'ig' | 'yt' | 'podcast'
export type StageId = 'ideacion' | 'prep' | 'grabacion' | 'publicado'

export const STAGES: { id: StageId; label: string }[] = [
  { id: 'ideacion', label: 'Ideación' },
  { id: 'prep', label: 'Prep' },
  { id: 'grabacion', label: 'Grabación' },
  { id: 'publicado', label: 'Publicado' },
]
export const DONE_STAGE: StageId = 'publicado'

export interface ChannelMeta {
  name: string
  emoji: string
  color: string
}
export interface Goal {
  monthly: number
  weekly: number
}
export interface StageMove {
  stage: StageId
  at: string
}
export interface Card {
  id: string
  channel: ChannelId
  stage: StageId
  title: string
  notes: string
  driveUrl: string
  refUrl: string // link de videos de referencia
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  history: StageMove[]
}

/* ===== Instagram: sesiones de filmación + banco + posteo ===== */
export type SessionType = 's1' | 's2' | 's3a' | 's3b'
export type Funnel = 'tofu' | 'mofu'

export interface SessionDef {
  type: SessionType
  name: string
  energy: string
  location: string
  targetVideos: number
  // qué se filma en esta sesión (para la shotlist)
  shotlist: { format: string; count: number }[]
}

export const SESSION_DEFS: Record<SessionType, SessionDef> = {
  s1: {
    type: 's1',
    name: 'Screen Day',
    energy: 'Baja',
    location: 'Solo escritorio · screen record',
    targetVideos: 19,
    shotlist: [
      { format: 'Revealing Channel', count: 10 },
      { format: 'Tier List / Niche Ranking', count: 6 },
      { format: 'POV: You’re My Student', count: 3 },
    ],
  },
  s2: {
    type: 's2',
    name: 'Talking Head',
    energy: 'Baja',
    location: 'Mismo escritorio · cámara on',
    targetVideos: 13,
    shotlist: [
      { format: 'I Turn X into X', count: 5 },
      { format: 'Hot Take / Mindset Reset', count: 5 },
      { format: 'Failure Reveal / Identity Shift', count: 3 },
    ],
  },
  s3a: {
    type: 's3a',
    name: 'Side-by-Side',
    energy: 'Alta',
    location: 'Pared blanca',
    targetVideos: 4,
    shotlist: [{ format: 'Side-by-Side', count: 4 }],
  },
  s3b: {
    type: 's3b',
    name: 'People Call Me Lazy',
    energy: 'Alta',
    location: 'Pared blanca',
    targetVideos: 3,
    shotlist: [{ format: 'People Call Me Lazy', count: 3 }],
  },
}
export const SESSION_ORDER: SessionType[] = ['s1', 's2', 's3a', 's3b']

export interface FormatDef {
  id: string
  name: string
  zone: 1 | 2
  funnel: Funnel
  session: SessionType | null
}

// Zona 1 = film from hook (skip script). Zona 2 = script primero.
// Funnel default según el sample month (MoFu = negritas).
export const FORMATS: FormatDef[] = [
  { id: 'revealing', name: 'Revealing Channel', zone: 1, funnel: 'tofu', session: 's1' },
  { id: 'tierlist', name: 'Tier List / Ranking', zone: 1, funnel: 'tofu', session: 's1' },
  { id: 'pov', name: 'POV: You’re My Student', zone: 1, funnel: 'mofu', session: 's1' },
  { id: 'aicomp', name: 'AI Comparison', zone: 1, funnel: 'tofu', session: null },
  { id: 'turnx', name: 'I Turn X into X', zone: 1, funnel: 'tofu', session: 's2' },
  { id: 'hottake', name: 'Hot Take', zone: 2, funnel: 'tofu', session: 's2' },
  { id: 'mindset', name: 'Mindset Reset', zone: 2, funnel: 'tofu', session: 's2' },
  { id: 'failure', name: 'Failure Reveal', zone: 2, funnel: 'mofu', session: 's2' },
  { id: 'identity', name: 'Identity Shift', zone: 2, funnel: 'mofu', session: 's2' },
  { id: 'sidebyside', name: 'Side-by-Side', zone: 2, funnel: 'tofu', session: 's3a' },
  { id: 'lazy', name: 'People Call Me Lazy', zone: 2, funnel: 'tofu', session: 's3b' },
  { id: 'carousel', name: 'Carrusel (estático, no se filma)', zone: 1, funnel: 'tofu', session: null },
]

export interface FilmingSession {
  id: string
  type: SessionType
  month: string // YYYY-MM al que cuenta
  scheduledDate: string // YYYY-MM-DD
  completedDate: string | null // si se hizo (aunque sea tarde)
  bankedVideos: number
}

export interface IGPost {
  id: string
  date: string // YYYY-MM-DD
  formatId: string
  funnel: Funnel
  title: string
}

// Programación default de sesiones: semana del mes (1-4) + día de semana (1=Lun..7=Dom)
export interface SessionSchedule {
  weekOfMonth: number
  weekday: number
}

export interface Habit {
  id: string
  name: string
  emoji: string
  weeklyTarget: number // 0 = solo racha, sin meta semanal
}
export const DEFAULT_HABITS: Habit[] = [
  { id: 'gym', name: 'Gym', emoji: '🏋️', weeklyTarget: 5 },
  { id: 'dieta', name: 'Seguir dieta', emoji: '🥗', weeklyTarget: 7 },
  { id: 'meditar', name: 'Meditar', emoji: '🧘', weeklyTarget: 7 },
  { id: 'leer', name: 'Leer', emoji: '📖', weeklyTarget: 7 },
]

export interface Config {
  channels: Record<ChannelId, ChannelMeta>
  order: ChannelId[]
  goals: Record<ChannelId, Goal>
  // rotationAnchor: el lunes (YYYY-MM-DD) que corre S1. Cada lunes siguiente
  // avanza el ciclo S1→S2→S3A→S3B→S1... "Correr la rotación" = mover el ancla.
  rotationAnchor: string
  posting: { tofuPerWeek: number; mofuPerWeek: number }
  habits: Habit[]
  // Stakes reales (estilo DART): al 100% del día se desbloquea reward;
  // si el día queda incompleto, queda pendiente el punishment.
  reward: string
  punishment: string
}

/* ===== Capa de productividad: agenda semanal + check diario ===== */
// weekday 1=Lun .. 7=Dom. Producción cambia según el día.
export type DeliverableKind = 'batch' | 'longform' | 'podcast' | 'prep' | 'libre'

export interface ScheduleBlock {
  from: string // "HH:MM"
  to: string
  label: string
  kind: 'familia' | 'comida' | 'plan' | 'produccion' | 'gym' | 'sincamara'
}

// Bloques fijos Lun-Vie (el de producción se etiqueta dinámico por día).
export const DAILY_BLOCKS: ScheduleBlock[] = [
  { from: '06:00', to: '07:20', label: 'Familia / mañana', kind: 'familia' },
  { from: '07:20', to: '08:00', label: 'Desayuno', kind: 'comida' },
  { from: '08:00', to: '09:00', label: 'Café · plan del día', kind: 'plan' },
  { from: '09:00', to: '12:00', label: 'PRODUCCIÓN', kind: 'produccion' },
  { from: '12:30', to: '14:00', label: 'Gym', kind: 'gym' },
  { from: '14:00', to: '15:30', label: 'Almuerzo y descanso', kind: 'comida' },
  { from: '15:30', to: '17:30', label: 'Trabajo sin cámara (edición/prep/ads/comunidad)', kind: 'sincamara' },
]

// Qué se produce cada día de la semana laboral.
export const WEEKDAY_PLAN: Record<
  number,
  { kind: DeliverableKind; label: string }
> = {
  1: { kind: 'batch', label: 'Batch short-form (sesión del mes)' },
  2: { kind: 'longform', label: 'Long-form #1 (YouTube)' },
  3: { kind: 'podcast', label: 'Podcast' },
  4: { kind: 'longform', label: 'Long-form #2 (YouTube)' },
  5: { kind: 'prep', label: 'Prep · ideación · estrategia · KPIs' },
}

// Ciclo de rotación de batch (un lunes cada uno, repite).
export const SESSION_CYCLE: SessionType[] = ['s1', 's2', 's3a', 's3b']

export interface DayCheck {
  produccion: boolean
  deliverable: boolean
}

export interface AppState {
  config: Config
  cards: Card[] // ig / yt / podcast (kanban)
  sessions: FilmingSession[] // instagram filming (batch)
  posts: IGPost[] // instagram publicados (consumen banco)
  dayChecks: Record<string, DayCheck> // key YYYY-MM-DD
  habitLog: Record<string, Record<string, boolean>> // [date][habitId]=done
  // Ajustes del asistente: por fecha, override de horarios del bloque.
  blockOverrides: Record<
    string,
    { prodStart?: string; prodEnd?: string; gymStart?: string; gymEnd?: string }
  >
  celebrations: Record<string, boolean>
}

// Lunes de la semana SIGUIENTE (la rotación "comienza la próxima semana").
function nextWeekMondayKey(): string {
  const d = new Date()
  const dow = (d.getDay() + 6) % 7 // 0=Lun
  d.setDate(d.getDate() - dow + 7) // lunes de la semana que viene
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const defaultState = (): AppState => ({
  config: {
    channels: {
      ig: { name: 'Instagram', emoji: '📸', color: '#e1306c' },
      yt: { name: 'YouTube', emoji: '🎬', color: '#f87171' },
      podcast: { name: 'Podcast', emoji: '🎙️', color: '#a78bfa' },
    },
    order: ['ig', 'yt', 'podcast'],
    goals: {
      ig: { monthly: 40, weekly: 10 },
      yt: { monthly: 8, weekly: 2 },
      podcast: { monthly: 4, weekly: 1 },
    },
    rotationAnchor: nextWeekMondayKey(),
    posting: { tofuPerWeek: 7, mofuPerWeek: 3 },
    habits: DEFAULT_HABITS,
    reward: '45 min de algo que te gusta, sin culpa 🎬',
    punishment: '100 lagartijas 💪',
  },
  cards: [],
  sessions: [],
  posts: [],
  dayChecks: {},
  habitLog: {},
  blockOverrides: {},
  celebrations: {},
})

export const formatById = (id: string) => FORMATS.find((f) => f.id === id)
