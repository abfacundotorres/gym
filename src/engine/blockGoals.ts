import { exposureMetrics } from './e1rm'
import { addDays, weekStart, type ISODate } from './dates'
import type { ExerciseExposure } from './history'
import { isCompound } from './risk'
import type { Exercise, Mesocycle, Phase } from './types'

/**
 * Metas de e1RM por bloque (D-110). Para los ejercicios clave (compuestos que más hiciste) se toma tu ritmo real: cuánto subió el mejor e1RM
 * de un bloque al siguiente (ventanas del largo del bloque hacia atrás, mediana de los cambios). La meta de este bloque es ese ritmo sobre
 * tu mejor e1RM del bloque anterior, con tope de +5 % (nunca una meta de bajar: con ritmo nulo o negativo, la meta es mantener; en cut
 * también). Semana a semana se compara tu mejor e1RM hasta hoy con el camino lineal a la meta. Es una referencia mía, sin validar.
 */
export const GOAL_MAX_EXERCISES = 3
export const GOAL_MIN_EXPOSURES = 6
/** Ventanas con datos (al menos 2 exposiciones con e1RM cada una) para hablar de ritmo. */
export const GOAL_MIN_WINDOWS = 2
export const GOAL_MAX_WINDOWS = 4
export const GOAL_MAX_GAIN = 0.05
/** Diferencia contra el camino esperado, por debajo de la cual se dice "en camino". */
export const GOAL_TOLERANCE = 0.01

export type GoalStatus = 'ahead' | 'on' | 'behind' | 'unknown'
export interface BlockGoal {
  exerciseId: string
  /** Mejor e1RM del bloque anterior (kg comparables). */
  start: number
  goal: number
  /** Cambio por bloque que se tomó (0 a 0,05). */
  pace: number
  /** Dónde deberías estar esta semana en el camino lineal. */
  expected: number
  /** Mejor e1RM de este bloque hasta hoy, o null. */
  current: number | null
  status: GoalStatus
}

interface Point { date: ISODate; e1rm: number }

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** Mejor e1RM de cada ventana hacia atrás desde `start` (la más vieja primero), cortando en la primera ventana sin datos suficientes. */
function windowBests(points: Point[], start: ISODate, lengthWeeks: number): number[] {
  const out: number[] = []
  for (let k = 1; k <= GOAL_MAX_WINDOWS; k++) {
    const to = addDays(start, -(k - 1) * lengthWeeks * 7)
    const from = addDays(start, -k * lengthWeeks * 7)
    const inWin = points.filter((p) => p.date >= from && p.date < to)
    if (inWin.length < 2) break
    out.unshift(Math.max(...inWin.map((p) => p.e1rm)))
  }
  return out
}

export function blockGoal(
  ex: Pick<Exercise, 'id' | 'unit' | 'barKg' | 'sledKg'>,
  exposures: ExerciseExposure[],
  kgPerBrick: number,
  meso: Pick<Mesocycle, 'startDate' | 'accumulationWeeks'>,
  week: number,
  phase: Phase | undefined,
): BlockGoal | null {
  const points: Point[] = exposures.flatMap((e) => {
    const m = exposureMetrics(ex, e.item, e.date, e.sessionId, kgPerBrick)
    return m.e1rm != null ? [{ date: e.date, e1rm: m.e1rm }] : []
  })
  const start = weekStart(meso.startDate)
  const L = meso.accumulationWeeks + 1
  const bests = windowBests(points, start, L)
  if (bests.length < GOAL_MIN_WINDOWS) return null
  const deltas = bests.slice(1).map((b, i) => (b - bests[i]!) / bests[i]!)
  const pace = phase === 'cut' ? 0 : Math.min(GOAL_MAX_GAIN, Math.max(0, median(deltas)))
  const base = bests.at(-1)!
  const goal = base * (1 + pace)
  const w = Math.min(Math.max(week, 1), meso.accumulationWeeks)
  const expected = base + (goal - base) * (w / meso.accumulationWeeks)
  const inBlock = points.filter((p) => p.date >= start)
  const current = inBlock.length ? Math.max(...inBlock.map((p) => p.e1rm)) : null
  const status: GoalStatus = current == null ? 'unknown' : current >= expected * (1 + GOAL_TOLERANCE) ? 'ahead' : current <= expected * (1 - GOAL_TOLERANCE) ? 'behind' : 'on'
  return { exerciseId: ex.id, start: base, goal, pace, expected, current, status }
}

/** Los compuestos del plan con más exposiciones (mínimo GOAL_MIN_EXPOSURES), de más a menos. */
export function keyExerciseIds(planIds: string[], exercises: Map<string, Exercise>, exposureCount: (id: string) => number): string[] {
  return [...new Set(planIds)]
    .filter((id) => { const ex = exercises.get(id); return ex && isCompound(ex) && ex.unit !== 'minutes' && exposureCount(id) >= GOAL_MIN_EXPOSURES })
    .sort((a, b) => exposureCount(b) - exposureCount(a))
    .slice(0, GOAL_MAX_EXERCISES)
}
