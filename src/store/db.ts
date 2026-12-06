// Jednoduchý globální store (simulace backendu) s ukládáním do localStorage
import { useSyncExternalStore } from 'react'
import { createSeed, SEED_VERSION } from '../data/seed'
import type { DbState, User } from '../types'

const DB_KEY = 'frontend-proces-db'
const SESSION_KEY = 'frontend-proces-user'

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* úložiště nemusí být dostupné – data pak žijí jen v paměti */
  }
}

function load(): DbState {
  const raw = safeGet(DB_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DbState
      if (parsed.version === SEED_VERSION) return parsed
    } catch {
      /* poškozená data – použije se seed */
    }
  }
  return createSeed()
}

let state: DbState = load()
let currentUserId: string = safeGet(SESSION_KEY) ?? 'u-pm'
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const getDb = () => state

/** Změna stavu – fn dostane pracovní kopii, kterou může libovolně měnit */
export function updateDb(fn: (draft: DbState) => void) {
  const draft = structuredClone(state)
  fn(draft)
  state = draft
  safeSet(DB_KEY, JSON.stringify(state))
  emit()
}

export function resetDb() {
  state = createSeed()
  safeSet(DB_KEY, JSON.stringify(state))
  guide = { ...guide, projectId: null }
  safeSet(GUIDE_KEY, JSON.stringify(guide))
  emit()
}

// ---------- Režim průvodce ----------
const GUIDE_KEY = 'frontend-proces-guide'
export interface GuideState {
  enabled: boolean
  projectId: string | null // projekt, na kterém průvodce běží
  collapsed: boolean
}
let guide: GuideState = (() => {
  try {
    return { enabled: true, projectId: null, collapsed: false, ...JSON.parse(safeGet(GUIDE_KEY) ?? '{}') }
  } catch {
    return { enabled: false, projectId: null, collapsed: false }
  }
})()

export const getGuide = () => guide
export function setGuide(patch: Partial<GuideState>) {
  guide = { ...guide, ...patch }
  safeSet(GUIDE_KEY, JSON.stringify(guide))
  emit()
}
export const useGuide = () => useSyncExternalStore(subscribe, getGuide)

/** Aktuální simulovaný čas */
export const now = () => Date.now() + state.clockOffset

// ---------- Přihlášený uživatel (simulace přihlášení) ----------
export const getCurrentUser = (): User =>
  state.users.find((u) => u.id === currentUserId) ?? state.users[0]

export function setCurrentUser(id: string) {
  currentUserId = id
  safeSet(SESSION_KEY, id)
  emit()
}

// ---------- Hooky ----------
export const useDb = () => useSyncExternalStore(subscribe, getDb)
export const useCurrentUser = () => {
  useSyncExternalStore(subscribe, () => currentUserId)
  useDb()
  return getCurrentUser()
}
export const useUserName = () => {
  const db = useDb()
  return (id: string) => (id === 'system' ? 'Systém' : db.users.find((u) => u.id === id)?.name ?? id)
}
