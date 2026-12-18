import { isCompound } from './risk'
import type { Exercise, PlanDay, Session } from './types'

/**
 * Presupuesto de fatiga por sesión (D-116). Criterios míos, sin validar:
 * - Cada serie cuesta según el ejercicio: aislado 1, compuesto 2, compuesto con la zona lumbar (peso muerto rumano y parecidos) 3.
 * - Un día pasa de FATIGUE_BUDGET puntos y se avisa; el costo real depende de qué tan cerca del fallo se entrena, que el plan no sabe.
 * - Además se mira tu historial: un ejercicio que salteás o dejás sin series en la mitad o más de las últimas sesiones de ese día
 *   (con 4 o más) es una señal más real que cualquier presupuesto.
 */
export const FATIGUE_BUDGET = 40
export const SKIP_WINDOW = 6
export const SKIP_MIN_SESSIONS = 4
export const SKIP_RATE = 0.5

export function setCost(ex: Pick<Exercise, 'primary' | 'secondary' | 'cardio'>): number {
  if (ex.cardio) return 0
  if (!isCompound(ex)) return 1
  return ex.primary.includes('lower_back') || ex.secondary.includes('lower_back') ? 3 : 2
}

export interface DayFatigue {
  total: number
  /** Costo de cada ejercicio no opcional, en el orden del día. */
  items: { exerciseId: string; cost: number }[]
}

/** Ejercicios opcionales y cardio no cuentan: es lo que se hace si llegás bien. */
export function dayFatigue(day: PlanDay, exercises: Map<string, Exercise>): DayFatigue {
  const items: DayFatigue['items'] = []
  for (const it of day.items) {
    const ex = exercises.get(it.exerciseId)
    if (!ex || it.optional) continue
    items.push({ exerciseId: it.exerciseId, cost: it.sets * setCost(ex) })
  }
  return { total: items.reduce((a, x) => a + x.cost, 0), items }
}

export type FatigueIssue =
  | { kind: 'over_budget'; dayId: string; dayName: string; total: number; /** Último ejercicio del día: el candidato a recortar. */ trimExerciseId: string }
  | { kind: 'often_skipped'; dayId: string; dayName: string; exerciseId: string; skipped: number; of: number }

function untouched(item: Session['items'][number]): boolean {
  return !!item.skipped || item.sets.length === 0
}

export function fatigueIssues(days: PlanDay[], exercises: Map<string, Exercise>, sessions: Session[]): FatigueIssue[] {
  const out: FatigueIssue[] = []
  for (const d of days) {
    const f = dayFatigue(d, exercises)
    if (f.total > FATIGUE_BUDGET && f.items.length >= 2) out.push({ kind: 'over_budget', dayId: d.id, dayName: d.name, total: f.total, trimExerciseId: f.items.at(-1)!.exerciseId })
    const recent = sessions
      .filter((s) => s.planDayId === d.id && !s.extra && s.finishedAt != null && !s.deload)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, SKIP_WINDOW)
    if (recent.length < SKIP_MIN_SESSIONS) continue
    for (const it of d.items) {
      if (it.optional) continue
      const rows = recent.map((s) => s.items.find((x) => x.exerciseId === it.exerciseId || x.swappedFrom === it.exerciseId))
      const seen = rows.filter((r): r is NonNullable<typeof r> => r != null)
      if (seen.length < SKIP_MIN_SESSIONS) continue
      const skipped = seen.filter(untouched).length
      if (skipped / seen.length >= SKIP_RATE) out.push({ kind: 'often_skipped', dayId: d.id, dayName: d.name, exerciseId: it.exerciseId, skipped, of: seen.length })
    }
  }
  return out
}
