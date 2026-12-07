import { MUSCLES, type Exercise, type Muscle, type PlanDay } from './types'

/**
 * Reparto del volumen del plan en la semana (D-94). Criterios míos, sin validar:
 * - Frecuencia: un músculo con volumen semanal directo para repartir (MIN_WEEKLY_FOR_SPLIT series o más como primario) conviene entrenarlo en 2 días o más.
 * - Por sesión: más de MAX_SESSION_SETS series de un músculo en un mismo día rinde cada vez menos y cansa más.
 */
export const MIN_WEEKLY_FOR_SPLIT = 6
export const MAX_SESSION_SETS = 10
/** Un músculo "se entrena" un día si recibe al menos esto (series directas). */
export const MIN_DAY_SETS = 2

export type DistributionIssue =
  | { kind: 'low_frequency'; muscle: Muscle; weekly: number; days: number }
  | { kind: 'heavy_day'; muscle: Muscle; dayId: string; dayName: string; sets: number }

/** Series planificadas por músculo y por día: primarios 1 por serie, secundarios 0,5. Sin cardio ni opcionales. */
export function plannedByDay(days: PlanDay[], exercises: Map<string, Exercise>, directOnly = false): Map<string, Partial<Record<Muscle, number>>> {
  const out = new Map<string, Partial<Record<Muscle, number>>>()
  for (const d of days) {
    const acc: Partial<Record<Muscle, number>> = {}
    for (const it of d.items) {
      const ex = exercises.get(it.exerciseId)
      if (!ex || ex.cardio || it.optional) continue
      for (const m of ex.primary) acc[m] = (acc[m] ?? 0) + it.sets
      if (!directOnly) for (const m of ex.secondary) acc[m] = (acc[m] ?? 0) + it.sets * 0.5
    }
    out.set(d.id, acc)
  }
  return out
}

export function distributionIssues(days: PlanDay[], exercises: Map<string, Exercise>): DistributionIssue[] {
  const byDay = plannedByDay(days, exercises)
  const direct = plannedByDay(days, exercises, true)
  const issues: DistributionIssue[] = []
  for (const m of MUSCLES) {
    const perDay = days.map((d) => ({ d, sets: byDay.get(d.id)?.[m] ?? 0 }))
    // La frecuencia mira solo el trabajo directo: los secundarios (el pecho en el press de hombro) no piden su propio día.
    const directDays = days.map((d) => direct.get(d.id)?.[m] ?? 0)
    const weekly = directDays.reduce((a, x) => a + x, 0)
    const trained = directDays.filter((x) => x >= MIN_DAY_SETS).length
    if (weekly >= MIN_WEEKLY_FOR_SPLIT && trained < 2 && days.length >= 2) issues.push({ kind: 'low_frequency', muscle: m, weekly, days: trained })
    for (const x of perDay) if (x.sets > MAX_SESSION_SETS) issues.push({ kind: 'heavy_day', muscle: m, dayId: x.d.id, dayName: x.d.name, sets: x.sets })
  }
  return issues
}
