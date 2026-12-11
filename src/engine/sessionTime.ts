import type { Session } from './types'

/**
 * Duración real de una sesión (D-114). Antes se contaba desde "Empezar" hasta "Terminar", y una sesión que se abre a la mañana y se
 * entrena a la noche (o se termina al día siguiente) figuraba de 5, 11 o 23 horas. Ahora se suman los tramos entre dos marcas
 * (inicio, cada serie guardada, fin o ahora) y **ningún tramo cuenta más de 15 minutos**: una pausa más larga es tiempo fuera del
 * gimnasio, no entrenamiento. Sin horas de series (cargas viejas) se usa la diferencia simple.
 */
export const SESSION_PAUSE_CAP_MIN = 15
/** Con tanto entrenamiento real y ejercicios sin empezar, se ofrece cerrar saltando lo que falta (criterio mío, sin validar). */
export const LONG_SESSION_MIN = 120

type TimedSession = Pick<Session, 'items'> & Partial<Pick<Session, 'startedAt' | 'finishedAt'>>

/** Minutos de entrenamiento real; null si la sesión no tiene hora de inicio. `now` cierra la sesión en curso. */
export function activeMinutes(s: TimedSession, now?: number): number | null {
  if (s.startedAt == null) return null
  const done = s.items.flatMap((i) => i.sets.flatMap((x) => (x.doneAt != null ? [x.doneAt] : []))).sort((a, b) => a - b)
  const end = s.finishedAt ?? now
  if (!done.length) return end != null && end > s.startedAt ? Math.round((end - s.startedAt) / 60_000) : end != null ? 0 : null
  const marks = [s.startedAt, ...done, ...(end != null && end > done[done.length - 1]! ? [end] : [])]
  const cap = SESSION_PAUSE_CAP_MIN * 60_000
  let total = 0
  for (let i = 1; i < marks.length; i++) total += Math.min(cap, Math.max(0, marks[i]! - marks[i - 1]!))
  return Math.round(total / 60_000)
}
