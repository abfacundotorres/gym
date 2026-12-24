import { useSyncExternalStore } from 'react'
import type { CoachPlan } from './protocol'

/**
 * Conexión de este dispositivo (C-01). Vive en localStorage y no en la base: así no viaja en los backups (el token es una llave) y
 * reemplazar los datos con un backup no desconecta.
 */
export interface Link {
  token: string
  role: 'trainer' | 'athlete'
  name: string
  trainerName: string
  /** Alumno: versión del plan que está usando y última que bajó. */
  applied: number
  known: number
  /** Plan nuevo que todavía no empezó a usar. */
  pending?: { version: number; body: CoachPlan }
  /** Huella de cada sesión ya enviada, para mandar solo lo nuevo o lo corregido. */
  sent: Record<string, string>
  sentExercises?: string
  lastSync: number | null
  /** Alumno: hasta cuándo puede empezar sesiones sin volver a consultar, y si la cuenta del entrenador está activa (C-03). */
  trainUntil?: number
  coachActive?: boolean
  /** Recién conectado: falta traer lo que ya había compartido desde otro celular. */
  needsRestore?: boolean
}

const KEY = 'gym-coach'
const listeners = new Set<() => void>()
let cache: { raw: string | null; value: Link | null } | null = null

export function getLink(): Link | null {
  const raw = localStorage.getItem(KEY)
  if (cache?.raw !== raw) {
    let value: Link | null = null
    try { value = raw ? (JSON.parse(raw) as Link) : null } catch { /* dato roto: como si no hubiera conexión */ }
    cache = { raw, value }
  }
  return cache!.value
}

export function setLink(link: Link | null): void {
  if (link) localStorage.setItem(KEY, JSON.stringify(link))
  else localStorage.removeItem(KEY)
  for (const l of listeners) l()
}

/** Cambia algo de la conexión vigente. Si mientras tanto se desconectó o se conectó otra, no hace nada. */
export function patchLink(token: string, f: (l: Link) => Link): void {
  const cur = getLink()
  if (cur?.token === token) setLink(f(cur))
}

function subscribe(f: () => void): () => void {
  listeners.add(f)
  window.addEventListener('storage', f)
  return () => { listeners.delete(f); window.removeEventListener('storage', f) }
}
export const useLink = (): Link | null => useSyncExternalStore(subscribe, getLink)
