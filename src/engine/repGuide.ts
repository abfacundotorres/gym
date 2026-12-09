import { isCompound } from './risk'
import type { Exercise } from './types'

/**
 * Rango de repeticiones orientativo por tipo de ejercicio (D-105). La hipertrofia se logra en un rango muy amplio de reps si las series
 * se acercan al fallo, así que no es una regla dura: en compuestos pesados, muchas repeticiones suman fatiga general y de técnica antes
 * que estímulo (se suele trabajar en 6 a 10); en aislados, cargas muy altas cargan las articulaciones sin ventaja (10 a 20 funciona bien).
 * Criterio mío, sin validar: solo se avisa cuando el rango queda **entero** fuera de lo habitual y el ejercicio es tuyo de editar.
 */
export const COMPOUND_REPS: [number, number] = [6, 10]
export const ISOLATION_REPS: [number, number] = [10, 20]
/** Compuesto: se avisa si el mínimo supera esto (rango entero por encima). Aislado: si el máximo queda por debajo de esto. */
export const COMPOUND_MIN_LIMIT = 12
export const ISOLATION_MAX_LIMIT = 8

type RepEx = Pick<Exercise, 'secondary' | 'cardio' | 'range'>

/** Rango sugerido si el configurado queda entero fuera de lo habitual para su tipo; null si está bien (o es cardio). */
export function repRangeSuggestion(ex: RepEx): [number, number] | null {
  if (ex.cardio) return null
  if (isCompound(ex)) return ex.range[0] > COMPOUND_MIN_LIMIT ? COMPOUND_REPS : null
  return ex.range[1] < ISOLATION_MAX_LIMIT ? ISOLATION_REPS : null
}
