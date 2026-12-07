import { addDays, type ISODate } from './dates'
import type { Exercise, Muscle, Session } from './types'

/** Agujetas de un músculo antes de entrenar (D-90): 1 poco, 2 bastante, 3 mucho. Sin dato = nada. */
export type Soreness = 1 | 2 | 3
export type SorenessMap = Partial<Record<Muscle, Soreness>>

export const SORE_LABEL: Record<Soreness, string> = { 1: 'Poco', 2: 'Bastante', 3: 'Mucho' }

/** Días hacia atrás en que entrenar un músculo todavía puede dejar agujetas que importen (D-90). */
export const SORE_WINDOW_DAYS = 5

/** Carga que se pide hoy según las agujetas: 2 → −5 %, 3 → −10 %. Con 1 no se baja, solo no se sube. */
export function soreFactor(level: Soreness | undefined): number | null {
  return level === 2 ? 0.95 : level === 3 ? 0.9 : null
}

/** ¿Esta exposición se descarta como base de progresión? Con agujetas de 2 o más se entrenó por debajo de lo habitual. */
export function soreExcluded(level: Soreness | undefined): boolean {
  return level != null && level >= 2
}

/** El nivel que le toca a un ejercicio: el mayor entre sus músculos primarios. */
export function soreLevelFor(ex: Pick<Exercise, 'primary' | 'cardio'>, soreness: SorenessMap | undefined): Soreness | undefined {
  if (!soreness || ex.cardio) return undefined
  const levels = ex.primary.flatMap((m) => (soreness[m] ? [soreness[m]!] : []))
  return levels.length ? (Math.max(...levels) as Soreness) : undefined
}

/**
 * Músculos por los que vale la pena preguntar: los primarios de los ejercicios de hoy que se entrenaron en los últimos
 * `SORE_WINDOW_DAYS` días (sesiones terminadas, con al menos una serie efectiva). En el orden en que aparecen en el plan.
 */
export function musclesToAsk(
  todayExercises: Pick<Exercise, 'primary' | 'cardio'>[],
  sessions: Pick<Session, 'date' | 'status' | 'items'>[],
  exercises: Map<string, Pick<Exercise, 'primary'>>,
  today: ISODate,
): Muscle[] {
  const since = addDays(today, -SORE_WINDOW_DAYS)
  const trained = new Set<Muscle>()
  for (const s of sessions) {
    if (s.status !== 'finished' || s.date < since || s.date > today) continue
    for (const it of s.items) {
      if (it.skipped || !it.sets.some((x) => x.type === 'W')) continue
      for (const m of exercises.get(it.exerciseId)?.primary ?? []) trained.add(m)
    }
  }
  const out: Muscle[] = []
  for (const ex of todayExercises) {
    if (ex.cardio) continue
    for (const m of ex.primary) if (trained.has(m) && !out.includes(m)) out.push(m)
  }
  return out
}
