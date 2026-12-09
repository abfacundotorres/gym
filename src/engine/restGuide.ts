import { averageRest } from './rest'
import { isCompound } from './risk'
import type { Exercise, SetEntry } from './types'

/**
 * Pautas de descanso entre series de trabajo (D-102). La literatura de hipertrofia sugiere descansos más largos en compuestos
 * (2 a 3 min o más) y alcanzan 60 a 90 s en aislados; recortarlos en compuestos tiende a bajar las reps de las series siguientes.
 * Son pisos orientativos míos, no una prescripción: el descanso de cada ejercicio lo decidís vos (0 = sin temporizador).
 */
export const COMPOUND_REST_MIN = 120
export const ISOLATION_REST_MIN = 60
/** Se avisa del descanso real recién cuando es menos de esta parte del piso (para no avisar por un par de segundos). */
export const REST_TOLERANCE = 0.8
/** Con menos series con descanso medido, el promedio no dice nada. */
export const REST_MIN_SAMPLES = 2

type RestEx = Pick<Exercise, 'secondary' | 'cardio'>

/** Piso orientativo del descanso, en segundos; 0 en cardio. */
export function restFloor(ex: RestEx): number {
  if (ex.cardio) return 0
  return isCompound(ex) ? COMPOUND_REST_MIN : ISOLATION_REST_MIN
}

/** ¿El descanso configurado está por debajo del piso? 0 es "sin temporizador": decisión tuya, no se marca. */
export function restBelowFloor(ex: RestEx, restSec: number): boolean {
  return restSec > 0 && restSec < restFloor(ex)
}

/** Descanso real promedio de una sesión pasada si es claramente menor al piso del ejercicio; si no, null. */
export function shortRealRest(ex: RestEx, sets: SetEntry[]): number | null {
  const floor = restFloor(ex)
  const measured = sets.filter((s) => s.type === 'W' && s.restSec != null).length
  if (measured < REST_MIN_SAMPLES) return null
  const avg = averageRest(sets)
  return avg != null && avg < floor * REST_TOLERANCE ? Math.round(avg) : null
}
