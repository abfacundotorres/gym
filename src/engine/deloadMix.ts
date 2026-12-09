import type { ISODate } from './dates'
import { exposuresOf } from './history'
import { recentFeedback } from './ramp'
import { trendOf } from './stagnation'
import type { Exercise, Phase, Session } from './types'

/**
 * Deload por ejercicio (D-100). Una semana de deload baja series y carga en todo, pero la fatiga no está repartida igual: un músculo que
 * viene fácil, sin estancarse, no necesita bajar la carga, solo el volumen. Criterio mío, sin validar:
 * - **completo** (mitad de series y −10 % de carga): el ejercicio viene pesado según lo que respondiste (carga "pesada"), está estancado
 *   o en baja, o no hay respuestas para saberlo. Es lo de siempre y lo seguro.
 * - **liviano** (mitad de series, **mismo peso** de la última vez): respondiste carga "fácil" o "justa" en los últimos días y no está estancado.
 */
export type DeloadKind = 'full' | 'light'

export function deloadKind(ex: Exercise, sessions: Session[], today: ISODate, kgPerBrick: number, phase?: Phase): DeloadKind {
  if (ex.cardio) return 'full'
  const fb = recentFeedback(ex, sessions, today)
  if (fb?.work == null || fb.work === 3) return 'full'
  const trend = trendOf(ex, exposuresOf(sessions, ex.id), kgPerBrick, phase).trend
  return trend === 'stagnant' || trend === 'regressing' ? 'full' : 'light'
}
