/**
 * Meta de esfuerzo por semana (D-91). Las semanas de acumulación empiezan con reservas (RIR 3: llegar a 3 repeticiones del fallo)
 * y se acercan al fallo de a poco hasta RIR 1 en la última; nunca se programa el fallo (RIR 0): con 3 días pesados, la carga que
 * lastima es la que se hace al límite, y las reps de más no se pagan en recuperación. Heurística mía, inspirada en la idea general
 * de ir bajando las reservas a lo largo del bloque, no en la tabla de ninguna app. El deload no tiene meta: es liviano.
 */
export const RIR_START = 3
export const RIR_END = 1

/** RIR objetivo de la semana `week` (1 = primera) de un bloque con `accumulationWeeks` semanas de acumulación; null fuera de rango. */
export function targetRir(week: number, accumulationWeeks: number): number | null {
  if (!Number.isInteger(week) || week < 1 || accumulationWeeks < 1 || week > accumulationWeeks) return null
  if (accumulationWeeks === 1) return RIR_END
  const t = RIR_START - ((RIR_START - RIR_END) * (week - 1)) / (accumulationWeeks - 1)
  return Math.round(t)
}

/** Texto corto de la meta: "dejá 2 en reserva". */
export function rirText(rir: number): string {
  return rir <= 0 ? 'llegá al fallo' : `dejá ${rir} en reserva`
}

/** Cuánto de más (positivo) o de menos (negativo) te quedó en reserva en la última serie respecto de la meta de esa sesión. */
export function rirGap(achieved: number | undefined, target: number | undefined): number | null {
  return achieved == null || target == null ? null : achieved - target
}

/** Con 2 o más repeticiones de reserva por encima de la meta, la carga o las reps de hoy quedaron cortas. */
export const RIR_EASY_GAP = 2
/** Con 2 o más repeticiones menos de reserva que la meta, te pasaste de esfuerzo. */
export const RIR_HARD_GAP = -2
