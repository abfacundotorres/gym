import type { Exercise, SetEntry } from './types'

/**
 * Autorregulación en vivo (D-96): si una serie de trabajo sale por debajo del mínimo del rango, se ofrece bajar un escalón
 * para las que faltan. Solo baja, nunca sube; es una oferta, no se aplica sola. Criterios míos, sin validar.
 */
export const AUTOREG_MAX_STEPS = 2

export interface LiveInput {
  ex: Pick<Exercise, 'increment' | 'range' | 'cardio'>
  /** Rango de reps de hoy (override del plan si hay). */
  range?: [number, number]
  /** Series ya hechas del ejercicio. */
  done: SetEntry[]
  /** Peso sugerido al empezar (la referencia para no bajar más de AUTOREG_MAX_STEPS escalones). */
  startWeight: number | null
  /** Series de trabajo que faltan. */
  remaining: number
}

/** Peso al que se ofrece bajar para las series que faltan, o null si no corresponde. */
export function liveSuggestion(i: LiveInput): number | null {
  if (i.ex.cardio || i.remaining <= 0 || i.startWeight == null) return null
  const last = i.done.filter((s) => s.type === 'W').at(-1)
  if (!last || last.flag || last.weight == null || last.reps == null) return null
  const [min] = i.range ?? i.ex.range
  if (last.reps >= min) return null
  const next = Math.round((last.weight - i.ex.increment) * 1000) / 1000
  if (next <= 0 || next < i.startWeight - AUTOREG_MAX_STEPS * i.ex.increment - 1e-9) return null
  return next
}
