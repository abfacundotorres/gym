import { volumeByMuscle } from './volume'
import type { Exercise, Muscle, MuscleFeedback, Session } from './types'

/** Pump y carga de trabajo por músculo, que se piden al terminar una sesión (D-92). */
export const PUMP_LABEL: Record<1 | 2 | 3, string> = { 1: 'Poco', 2: 'Bien', 3: 'Mucho' }
export const WORK_LABEL: Record<1 | 2 | 3, string> = { 1: 'Fácil', 2: 'Justa', 3: 'Pesada' }

/** Series efectivas mínimas de un músculo en la sesión para preguntar por él (con menos no hay mucho que sentir). */
export const FEEDBACK_MIN_SETS = 2

/** Músculos por los que se pregunta al terminar: los de la sesión con al menos FEEDBACK_MIN_SETS series (primarias o secundarias a medias). */
export function feedbackMuscles(session: Pick<Session, 'items'>, exercises: Map<string, Exercise>): Muscle[] {
  return (Object.entries(volumeByMuscle(session.items, exercises)) as [Muscle, { total: number }][])
    .filter(([, v]) => v.total >= FEEDBACK_MIN_SETS)
    .sort((a, b) => b[1].total - a[1].total)
    .map(([m]) => m)
}

/** Sesiones recientes con feedback que se miran para saber si la carga viene pesada. */
export const HEAVY_WINDOW = 3
/** Respuestas de carga mínimas en esa ventana, y qué parte tiene que ser "pesada", para dar la señal. */
export const HEAVY_MIN_ANSWERS = 4
export const HEAVY_SHARE = 0.5

/**
 * Señal de fatiga a partir de lo que respondiste (D-92): en las últimas sesiones con feedback, la mitad o más de las respuestas de
 * carga es "pesada". Sirve para sugerir el deload; no cambia cargas. Devuelve la parte de "pesada" o null si no hay datos suficientes.
 */
export function heavyShare(sessions: Pick<Session, 'date' | 'status' | 'feedback'>[]): number | null {
  const recent = sessions
    .filter((s) => s.status === 'finished' && s.feedback && Object.keys(s.feedback).length)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, HEAVY_WINDOW)
  const works = recent.flatMap((s) => Object.values(s.feedback!).flatMap((f: MuscleFeedback) => (f.work != null ? [f.work] : [])))
  if (works.length < HEAVY_MIN_ANSWERS) return null
  return works.filter((w) => w === 3).length / works.length
}
