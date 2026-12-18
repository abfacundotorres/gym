import { exposureMetrics } from './e1rm'
import { addDays, daysBetween, weekStart, type ISODate } from './dates'
import { exposuresOf } from './history'
import type { Exercise, Session } from './types'

/**
 * Lectura del progreso (D-120). Criterios míos, sin validar.
 * - Proyección: del mejor e1RM de cada semana (últimas 12), una recta por mínimos cuadrados. Hacen falta 4 semanas con datos que abarquen 4 o más.
 *   Se proyecta solo 4 semanas hacia adelante y con tope de +6 % (un ritmo así no se sostiene); con pendiente de ±0,25 %/sem o menos se dice "parejo".
 * - Lectura: últimas 4 semanas contra las 4 anteriores: por ejercicio, el mejor e1RM de cada ventana (mínimo 2 exposiciones en cada una);
 *   más de +1 % mejoró, menos de −1 % bajó, entre medio está parejo.
 */
export const PROJ_WEEKS = 12
export const PROJ_MIN_WEEKS = 4
export const PROJ_MIN_SPAN = 4
export const PROJ_HORIZON = 4
export const PROJ_MAX_GAIN = 0.06
export const FLAT_PCT = 0.25
export const READ_WEEKS = 4
export const READ_TOL = 0.01
export const READ_MIN_EXPOSURES = 2

type Ex = Pick<Exercise, 'id' | 'unit' | 'barKg' | 'sledKg'>
interface Point { date: ISODate; e1rm: number }

export function e1rmPoints(ex: Ex, sessions: Session[], kgPerBrick: number): Point[] {
  return exposuresOf(sessions, ex.id).flatMap((e) => {
    const m = exposureMetrics(ex, e.item, e.date, e.sessionId, kgPerBrick)
    return m.e1rm != null ? [{ date: e.date, e1rm: m.e1rm }] : []
  })
}

export type ProjectionTrend = 'rising' | 'flat' | 'falling'
export interface Projection {
  /** Valor de la recta en la última semana (kg comparables). */
  current: number
  /** kg por semana. */
  slope: number
  /** e1RM esperado en PROJ_HORIZON semanas si el ritmo sigue (con tope). */
  projected: number
  trend: ProjectionTrend
  weeks: number
}

export function projectE1rm(points: Point[], today: ISODate): Projection | null {
  const since = addDays(weekStart(today), -(PROJ_WEEKS - 1) * 7)
  const byWeek = new Map<ISODate, number>()
  for (const p of points) {
    if (p.date < since || p.date > today) continue
    const w = weekStart(p.date)
    byWeek.set(w, Math.max(byWeek.get(w) ?? 0, p.e1rm))
  }
  const weeks = [...byWeek.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
  if (weeks.length < PROJ_MIN_WEEKS) return null
  const x = weeks.map(([w]) => daysBetween(weeks[0]![0], w) / 7)
  if (x.at(-1)! < PROJ_MIN_SPAN) return null
  const y = weeks.map(([, v]) => v)
  const mx = x.reduce((a, b) => a + b, 0) / x.length
  const my = y.reduce((a, b) => a + b, 0) / y.length
  const den = x.reduce((a, xi) => a + (xi - mx) ** 2, 0)
  const slope = x.reduce((a, xi, i) => a + (xi - mx) * (y[i]! - my), 0) / den
  const current = my + slope * (x.at(-1)! - mx)
  const pct = (slope / current) * 100
  const trend: ProjectionTrend = pct > FLAT_PCT ? 'rising' : pct < -FLAT_PCT ? 'falling' : 'flat'
  const gain = Math.min(slope * PROJ_HORIZON, current * PROJ_MAX_GAIN)
  return { current, slope, projected: current + (trend === 'flat' ? 0 : gain), trend, weeks: weeks.length }
}

export type Change = 'better' | 'same' | 'worse'
export interface ExerciseChange { exerciseId: string; before: number; after: number; change: Change }

/** Mejor e1RM de las últimas 4 semanas contra las 4 anteriores, por ejercicio con datos suficientes en las dos ventanas. */
export function readChanges(exs: Ex[], sessions: Session[], kgPerBrick: number, today: ISODate): ExerciseChange[] {
  const end = addDays(weekStart(today), 7) // fin exclusivo: incluye la semana en curso
  const mid = addDays(end, -READ_WEEKS * 7)
  const start = addDays(mid, -READ_WEEKS * 7)
  const out: ExerciseChange[] = []
  for (const ex of exs) {
    const pts = e1rmPoints(ex, sessions, kgPerBrick)
    const a = pts.filter((p) => p.date >= start && p.date < mid)
    const b = pts.filter((p) => p.date >= mid && p.date < end)
    if (a.length < READ_MIN_EXPOSURES || b.length < READ_MIN_EXPOSURES) continue
    const before = Math.max(...a.map((p) => p.e1rm))
    const after = Math.max(...b.map((p) => p.e1rm))
    const d = (after - before) / before
    out.push({ exerciseId: ex.id, before, after, change: d > READ_TOL ? 'better' : d < -READ_TOL ? 'worse' : 'same' })
  }
  return out.sort((x, y) => (y.after / y.before) - (x.after / x.before))
}

export interface Adherence { done: number; planned: number }

/** Sesiones terminadas (sin deload) en las últimas 4 semanas contra las que pedía el plan (días de plan × semanas). */
export function adherence(sessions: Session[], planDaysCount: number, today: ISODate): Adherence {
  const end = addDays(weekStart(today), 7)
  const from = addDays(end, -READ_WEEKS * 7)
  const done = sessions.filter((s) => s.status === 'finished' && !s.deload && !s.extra && s.date >= from && s.date < end).length
  return { done, planned: planDaysCount * READ_WEEKS }
}

export type Advice = 'worse_many' | 'low_adherence' | 'all_better' | 'mixed' | 'few_data'

/** Qué decir con lo anterior: una sola línea de qué hacer, de lo más importante a lo menos. */
export function advise(changes: ExerciseChange[], adh: Adherence): Advice {
  if (adh.planned > 0 && adh.done / adh.planned < 0.7) return 'low_adherence'
  if (changes.length < 2) return 'few_data'
  const worse = changes.filter((c) => c.change === 'worse').length
  if (worse >= 2 && worse / changes.length >= 0.4) return 'worse_many'
  if (changes.every((c) => c.change !== 'worse') && changes.some((c) => c.change === 'better')) return 'all_better'
  return 'mixed'
}

export const ADVICE_TEXT: Record<Advice, string> = {
  low_adherence: 'Fuiste a menos del 70 % de las sesiones del plan. Antes de sumar volumen, ganá constancia: la frecuencia pesa más que cualquier ajuste fino.',
  worse_many: 'Varios ejercicios bajaron. Revisá sueño, comida y el cansancio acumulado; si venís cargando fuerte, un deload suele recuperar el nivel.',
  all_better: 'Todo lo medible mejoró o quedó parejo: seguí con el plan sin cambios grandes.',
  mixed: 'Resultado mixto: nada preocupante. Fijate en los ejercicios que bajaron antes de tocar el resto.',
  few_data: 'Todavía hay pocos datos comparables para sacar una conclusión.',
}
