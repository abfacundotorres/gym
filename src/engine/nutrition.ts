import { PHASE_RATE, phaseCheck, ratePct } from './phaseTrend'
import type { Phase } from './types'

/**
 * Nutrición ligada a la fase (D-117). Pautas generales, no una prescripción, y criterio mío sin validar:
 * - Proteína: 1,6 a 2,2 g por kg de peso (bulk y mantenimiento) y 2,0 a 2,4 en cut, donde ayuda a conservar músculo. Redondeado a 5 g.
 * - Calorías: la app no sabe cuánto comés. Compara el ritmo real de tu peso con el centro del ritmo esperado de la fase y, si te desviás,
 *   propone sumar o restar calorías por día (1 kg de peso ≈ 7700 kcal), de a 50, nunca más de 300 por paso y nada menos de 100.
 *   Con el ritmo dentro de lo esperado no propone nada.
 */
export const KCAL_PER_KG = 7700
export const KCAL_MIN_STEP = 100
export const KCAL_MAX_STEP = 300
/** Después de cambiar las calorías, el peso tarda en acomodarse: se mira desde esta cantidad de días después. */
export const ADAPT_DAYS = 7

export function proteinTarget(kg: number, phase: Phase | undefined): [number, number] {
  const [lo, hi] = phase === 'cut' ? [2.0, 2.4] : [1.6, 2.2]
  const r5 = (x: number) => Math.round(x / 5) * 5
  return [r5(kg * lo), r5(kg * hi)]
}

/** Ritmo objetivo de la fase en % por semana: el centro del rango. */
export const targetPct = (phase: Phase): number => (PHASE_RATE[phase][0] + PHASE_RATE[phase][1]) / 2

/**
 * Kcal por día a sumar (+) o restar (−) para acercarte al ritmo de la fase; 0 si ya vas bien o el desvío es chico.
 * `rateKg` es el cambio real en kg por semana y `kg` tu último peso.
 */
export function kcalAdjustment(phase: Phase, rateKg: number, kg: number): number {
  if (phaseCheck(phase, ratePct(rateKg, kg)) === 'on_track') return 0
  const wantKgPerWeek = (targetPct(phase) / 100) * kg
  const raw = ((wantKgPerWeek - rateKg) * KCAL_PER_KG) / 7
  const step = Math.round(Math.abs(raw) / 50) * 50
  if (step < KCAL_MIN_STEP) return 0
  return Math.sign(raw) * Math.min(KCAL_MAX_STEP, step)
}
