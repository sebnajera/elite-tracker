import { createClient, SupabaseClient } from '@supabase/supabase-js'
import { AppState, defaultState } from './types'

const LS_KEY = 'el-motor-state-v1'
const SUPA_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let supa: SupabaseClient | null = null
if (SUPA_URL && SUPA_KEY) {
  supa = createClient(SUPA_URL, SUPA_KEY)
}

export const cloudEnabled = () => supa !== null

// Merge para no perder claves nuevas si el schema evoluciona
function hydrate(raw: Partial<AppState> | null): AppState {
  const base = defaultState()
  if (!raw) return base
  return {
    config: {
      channels: { ...base.config.channels, ...(raw.config?.channels ?? {}) },
      // Migración: garantizar que TODOS los canales (incl. Instagram) estén
      // en el order aunque el estado guardado sea de una versión vieja.
      order: (() => {
        const persisted = Array.isArray(raw.config?.order) ? raw.config!.order : []
        const valid = persisted.filter((c) => base.config.order.includes(c))
        const missing = base.config.order.filter((c) => !valid.includes(c))
        return [...valid, ...missing]
      })(),
      goals: { ...base.config.goals, ...(raw.config?.goals ?? {}) },
      rotationAnchor: raw.config?.rotationAnchor ?? base.config.rotationAnchor,
      posting: { ...base.config.posting, ...(raw.config?.posting ?? {}) },
      habits:
        Array.isArray(raw.config?.habits) && raw.config!.habits.length
          ? raw.config!.habits
          : base.config.habits,
      reward: raw.config?.reward ?? base.config.reward,
      punishment: raw.config?.punishment ?? base.config.punishment,
    },
    cards: Array.isArray(raw.cards) ? raw.cards : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    posts: Array.isArray(raw.posts) ? raw.posts : [],
    dayChecks: raw.dayChecks ?? {},
    habitLog: raw.habitLog ?? {},
    blockOverrides: raw.blockOverrides ?? {},
    celebrations: raw.celebrations ?? {},
  }
}

export async function loadState(): Promise<AppState> {
  if (supa) {
    try {
      const { data, error } = await supa
        .from('motor_state')
        .select('state')
        .eq('id', 1)
        .maybeSingle()
      if (error) throw error
      return hydrate((data?.state as AppState) ?? null)
    } catch (e) {
      console.warn('Supabase load falló, usando localStorage:', e)
    }
  }
  try {
    const raw = localStorage.getItem(LS_KEY)
    return hydrate(raw ? JSON.parse(raw) : null)
  } catch {
    return defaultState()
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

export function saveState(state: AppState) {
  // localStorage siempre (respaldo instantáneo)
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state))
  } catch {
    /* quota */
  }
  if (!supa) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(async () => {
    try {
      await supa!.from('motor_state').upsert({ id: 1, state, updated_at: new Date().toISOString() })
    } catch (e) {
      console.warn('Supabase save falló:', e)
    }
  }, 800)
}
