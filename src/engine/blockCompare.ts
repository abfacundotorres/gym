import { exposureMetrics } from './e1rm'
import { exposuresOf } from './history'
import type { Exercise, Session } from './types'

/**
 * Comparar bloques (D-126). Criterios míos, sin validar.
 * - Un bloque es el conjunto de sesiones terminadas con el mismo `mesocycleId`. Se comparan los dos más recientes que tengan al menos
 *   `BLOCK_MIN_SESSIONS` sesiones que cuenten (sin deload ni vuelta tras pausa).
 * - Por ejercicio: el mejor e1RM de cada bloque (como en el resto de la app, solo series válidas); se muestra solo si está en los dos.
 *   Más de +1 % mejoró, menos de −1 % bajó, entre medio parejo.
 * - Totales: sesiones y series de trabajo de cada bloque (descriptivo, no es una vara).
 */
export const BLOCK_MIN_SESSIONS = 3
export const BLOCK_TOL = 0.01

type Ex = Pick<Exercise, 'id' | 'unit' | 'barKg' | 'sledKg'>
export interface BlockStats { id: string; start: string; sessions: number; workSets: number }
export interface BlockExercise { exerciseId: string; before: number; after: number; change: 'better' | 'same' | 'worse' }
export interface BlockComparison { previous: BlockStats; current: BlockStats; exercises: BlockExercise[] }

const counts = (s: Session) => s.status === 'finished' && !s.deload && s.comebackDays == null && s.mesocycleId != null

export function blockStats(sessions: Session[]): BlockStats[] {
  const by = new Map<string, Session[]>()
  for (const s of sessions) if (counts(s)) by.set(s.mesocycleId!, [...(by.get(s.mesocycleId!) ?? []), s])
  return [...by.entries()]
    .map(([id, list]) => ({
      id,
      start: list.reduce((m, s) => (s.date < m ? s.date : m), list[0]!.date),
      sessions: list.length,
      workSets: list.reduce((n, s) => n + s.items.reduce((k, it) => k + (it.skipped ? 0 : it.sets.filter((x) => x.type === 'W').length), 0), 0),
    }))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.id < b.id ? -1 : 1))
}

function bestE1rm(ex: Ex, sessions: Session[], kgPerBrick: number): number | null {
  let best: number | null = null
  for (const e of exposuresOf(sessions, ex.id)) {
    const m = exposureMetrics(ex, e.item, e.date, e.sessionId, kgPerBrick)
    if (m.e1rm != null && (best == null || m.e1rm > best)) best = m.e1rm
  }
  return best
}

export function compareBlocks(sessions: Session[], exercises: Ex[], kgPerBrick: number): BlockComparison | null {
  const blocks = blockStats(sessions).filter((b) => b.sessions >= BLOCK_MIN_SESSIONS)
  if (blocks.length < 2) return null
  const previous = blocks[blocks.length - 2]!
  const current = blocks[blocks.length - 1]!
  const inBlock = (id: string) => sessions.filter((s) => counts(s) && s.mesocycleId === id)
  const prevS = inBlock(previous.id)
  const curS = inBlock(current.id)
  const out: BlockExercise[] = []
  for (const ex of exercises) {
    if (ex.unit === 'minutes') continue
    const before = bestE1rm(ex, prevS, kgPerBrick)
    const after = bestE1rm(ex, curS, kgPerBrick)
    if (before == null || after == null || before <= 0) continue
    const r = after / before - 1
    out.push({ exerciseId: ex.id, before, after, change: r > BLOCK_TOL ? 'better' : r < -BLOCK_TOL ? 'worse' : 'same' })
  }
  out.sort((a, b) => b.after / b.before - a.after / a.before)
  return { previous, current, exercises: out }
}
