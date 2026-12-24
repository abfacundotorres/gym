import { CATALOG } from '../engine/catalog'
import { starterExercises } from '../engine/onboarding'
import type { Exercise, PlanDay } from '../engine/types'
import type { CoachPlan } from './protocol'
import { shareExercise } from './share'

/** Ejercicios con los que el entrenador arma el plan: los del alumno (como él los tiene cargados), los del plan y el catálogo. */
export function coachExercises(athlete: Exercise[], plan: Exercise[], created: Exercise[]): Exercise[] {
  const out = new Map<string, Exercise>()
  for (const e of [...athlete, ...plan, ...created, ...starterExercises('gym')]) if (!out.has(e.id) && !e.archived && !e.cardio) out.set(e.id, e)
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Plan listo para mandar: los días y solo los ejercicios que nombra. */
export function planPayload(days: PlanDay[], exercises: Exercise[]): CoachPlan {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const used = new Set(days.flatMap((d) => d.items.flatMap((i) => [i.exerciseId, ...i.alt.filter((a) => byId.has(a))])))
  return {
    days: days.map((d, n) => ({ ...d, name: d.name.trim() || `Día ${n + 1}`, items: d.items.map((i) => ({ ...i, alt: i.alt.filter((a) => byId.has(a)) })) })),
    exercises: [...used].map((id) => byId.get(id) ?? CATALOG.find((c) => c.id === id)).filter((e) => e !== undefined).map(shareExercise),
  }
}
