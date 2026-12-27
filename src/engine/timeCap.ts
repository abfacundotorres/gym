import { sessionSets } from './comeback'
import { isCompound } from './risk'
import { DEFAULT_RULES, type Rules } from './rules'
import { activeMinutes } from './sessionTime'
import type { Exercise, PlanDay, Session } from './types'

/**
 * "Hoy tengo X minutos" (D-141): recorta la sesión para que entre en ese tiempo, a TU ritmo. Criterio mío, sin validar:
 * 1. Se sacan los opcionales. 2. Se bajan series de a una hasta 2 por ejercicio, primero en el que más tiene y en los aislados.
 * 3. Si no alcanza, se sacan ejercicios: primero aislados cuyo músculo ya trabaja otro que queda, después compuestos repetidos (otro que queda tiene
 *    el mismo músculo principal), después los demás aislados y al final los otros compuestos;
 *    a igualdad, el último del plan. Siempre queda uno. 4. Si sobró lugar, se devuelven series, primero a los compuestos.
 */
export const TIME_OPTIONS = [30, 45, 60, 75] as const
export const MIN_SETS_TODAY = 2
/** Sin historial suficiente: aproximaciones, cambios de máquina y esperas sobre el tiempo de descanso y serie. */
export const DEFAULT_PACE = 1.4
export const PACE_SESSIONS = 8
export const PACE_MIN_SESSIONS = 3
const SET_SEC = 45
/** Minutos que se le calculan a cada serie de un ejercicio por tiempo (cardio). */
const CARDIO_MIN = 10

type TimedEx = Pick<Exercise, 'restSec' | 'unit'>
const setMinutes = (ex: TimedEx | undefined): number => ((ex?.restSec ?? 90) + SET_SEC) / 60

/**
 * Cuánto tardás de verdad contra "descanso + 45 s por serie de trabajo": la mediana de tus últimas 8 sesiones con al menos 5 series y 20 minutos.
 * Con menos de 3, un valor general.
 */
export function paceOf(sessions: Session[], exercises: Map<string, Exercise>): { factor: number; measured: boolean } {
  const ratios = sessions
    .filter((s) => s.status === 'finished' && s.startedAt != null)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .flatMap((s) => {
      const work = s.items.flatMap((i) => (i.skipped ? [] : i.sets.filter((x) => x.type === 'W' && x.minutes == null).map(() => setMinutes(exercises.get(i.exerciseId)))))
      const real = activeMinutes(s)
      return work.length >= 5 && real != null && real >= 20 ? [real / work.reduce((a, b) => a + b, 0)] : []
    })
    .slice(0, PACE_SESSIONS)
    .sort((a, b) => a - b)
  if (ratios.length < PACE_MIN_SESSIONS) return { factor: DEFAULT_PACE, measured: false }
  const mid = ratios.length >> 1
  const median = ratios.length % 2 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2
  return { factor: Math.min(3, Math.max(0.8, median)), measured: true }
}

export interface TrimmedSession {
  /** Series de hoy de los ejercicios que quedan, en el orden del plan. */
  sets: Record<string, number>
  /** Los que quedan afuera, en el orden del plan. */
  dropped: string[]
  /** Cuánto se calcula que lleva lo que queda y la sesión completa (sin opcionales). */
  minutes: number
  fullMinutes: number
  /** false = entra completa: no hace falta tocar nada. */
  changed: boolean
}

export function trimToTime(
  plan: Pick<PlanDay, 'items'>,
  exercises: Map<string, Exercise>,
  minutes: number,
  pace: number,
  today: { deload?: boolean; comebackDays?: number } = {},
  rules: Rules = DEFAULT_RULES,
): TrimmedSession {
  const rows = plan.items.map((i, idx) => {
    const ex = exercises.get(i.exerciseId)
    const full = sessionSets(today, i.sets, rules, i.exerciseId)
    return { id: i.exerciseId, idx, ex, optional: !!i.optional, full, sets: full, per: ex?.cardio || ex?.unit === 'minutes' ? CARDIO_MIN : setMinutes(ex) * pace, compound: !!ex && isCompound(ex) }
  })
  type Row = (typeof rows)[number]
  const cost = (rs: Row[]) => rs.reduce((a, r) => a + r.sets * r.per, 0)
  const all = cost(rows)
  let kept = rows.filter((r) => !r.optional)
  const fullMinutes = Math.round(cost(kept))
  if (all <= minutes || !kept.length) {
    return { sets: Object.fromEntries(rows.map((r) => [r.id, r.full])), dropped: [], minutes: Math.round(all), fullMinutes, changed: false }
  }

  while (cost(kept) > minutes) {
    const cut = kept.filter((r) => r.sets > MIN_SETS_TODAY).sort((a, b) => b.sets - a.sets || Number(a.compound) - Number(b.compound) || b.idx - a.idx)[0]
    if (!cut) break
    cut.sets -= 1
  }
  // Más alto = sale antes.
  const dropRank = (r: Row) => {
    const others = kept.filter((o) => o !== r)
    const covered = !!r.ex && r.ex.primary.every((m) => others.some((o) => o.ex?.primary.includes(m) || (!r.compound && o.ex?.secondary.includes(m))))
    return r.compound ? (covered ? 2 : 0) : covered ? 3 : 1
  }
  while (cost(kept) > minutes && kept.length > 1) {
    const out = [...kept].sort((a, b) => dropRank(b) - dropRank(a) || b.idx - a.idx)[0]!
    kept = kept.filter((r) => r !== out)
  }
  for (;;) {
    const add = kept.filter((r) => r.sets < r.full && cost(kept) + r.per <= minutes).sort((a, b) => a.sets - b.sets || Number(b.compound) - Number(a.compound) || a.idx - b.idx)[0]
    if (!add) break
    add.sets += 1
  }
  return { sets: Object.fromEntries(kept.map((r) => [r.id, r.sets])), dropped: rows.filter((r) => !kept.includes(r)).map((r) => r.id), minutes: Math.round(cost(kept)), fullMinutes, changed: true }
}
