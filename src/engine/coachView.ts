import { addDays, weekStart, type ISODate } from './dates'
import { exposureMetrics } from './e1rm'
import { exposuresOf } from './history'
import type { Exercise, Session } from './types'

/** Sesiones terminadas por semana (lunes a domingo), de la más vieja a la actual. */
export function weeklySessions(sessions: Pick<Session, 'date'>[], today: ISODate, weeks = 4): { monday: ISODate; n: number }[] {
  const start = weekStart(today)
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(start, -7 * (weeks - 1 - i))
    return { monday, n: sessions.filter((s) => weekStart(s.date) === monday).length }
  })
}

export interface Trend { exercise: Exercise; first: number; last: number; pct: number; n: number }

/**
 * Cómo viene cada ejercicio (C-02): mejor e1RM de la primera contra la última exposición con dato, dentro de lo que se sincronizó.
 * Solo descripción, sin umbrales: hacen falta al menos 2. Ladrillos con un peso fijo cualquiera: el porcentaje no cambia.
 */
export function trends(sessions: Session[], exercises: Exercise[], ids: string[]): Trend[] {
  const out: Trend[] = []
  for (const id of new Set(ids)) {
    const exercise = exercises.find((e) => e.id === id)
    if (!exercise) continue
    const vals = exposuresOf(sessions, id).map((x) => exposureMetrics(exercise, x.item, x.date, x.sessionId, 5).e1rm).filter((v): v is number => v != null && v > 0)
    if (vals.length < 2) continue
    const first = vals[0]!, last = vals.at(-1)!
    out.push({ exercise, first, last, pct: Math.round((last / first - 1) * 1000) / 10, n: vals.length })
  }
  return out
}
