import { RIR_EASY_GAP, rirGap } from './effort'
import type { ExerciseExposure } from './history'
import { progressionWeight, validSets, type ValidSet } from './validity'

/**
 * Cruce del RIR que cargás con lo que pasó después (D-106). Quien carga un RIR alto ("me sobraban 3") y la vez siguiente, al mismo peso,
 * no suma ni una repetición, probablemente subestimó lo cerca del fallo que estaba. Si eso se repite, el RIR "fácil" se toma con un punto
 * de descuento: hace falta un punto más de reserva para que la app te pida sumar hasta 2 reps de golpe. Solo mira hacia el lado optimista
 * (un RIR bajo ya frena la progresión por su cuenta) y es un criterio mío, sin validar: que no subas reps también puede ser cansancio.
 */
export const TRUST_WINDOW = 6
export const TRUST_MIN_PAIRS = 3
export const TRUST_SHARE = 0.6

/** RIR de la última serie efectiva al peso de trabajo, y ese peso. */
function lastRirAt(valid: ValidSet[], weight: number | null): number | undefined {
  return weight == null ? undefined : valid.filter((v) => v.weight === weight).at(-1)?.set.rir
}
const repsAt = (valid: ValidSet[], weight: number) => valid.filter((v) => v.weight === weight).reduce((n, v) => n + v.reps, 0)

/** ¿Ese RIR cargado fue "fácil"? Contra la meta de la sesión; sin meta, 3 o más de reserva (igual que en la progresión). */
export function reportedEasy(rir: number | undefined, targetRir: number | undefined): boolean {
  if (rir == null) return false
  const gap = rirGap(rir, targetRir)
  return gap != null ? gap >= RIR_EASY_GAP : rir >= 3
}

/** ¿Tus RIR altos de las últimas veces no se vieron reflejados en repeticiones al repetir el mismo peso? */
export function rirLooksOptimistic(history: ExerciseExposure[], targetSets: number): boolean {
  let easy = 0
  let notReflected = 0
  const start = Math.max(0, history.length - 1 - TRUST_WINDOW)
  for (let i = start; i < history.length - 1; i++) {
    const a = validSets(history[i]!.item)
    const b = validSets(history[i + 1]!.item)
    const wa = progressionWeight(a, targetSets)
    const wb = progressionWeight(b, targetSets)
    if (wa == null || wa !== wb) continue
    if (!reportedEasy(lastRirAt(a, wa), history[i]!.targetRir)) continue
    easy++
    if (repsAt(b, wb) <= repsAt(a, wa)) notReflected++
  }
  return easy >= TRUST_MIN_PAIRS && notReflected / easy >= TRUST_SHARE
}
