import type { Phase } from './types'

/**
 * Tendencia del peso contra la fase (D-109). La fase la declarás vos (D-69); acá se compara con lo que hace tu peso. Los ritmos son pautas
 * generales en % del peso corporal por semana, no una meta: subir 0,1 a 0,5 %/sem en bulk (más rápido suma sobre todo grasa), bajar 0,25 a
 * 1 %/sem en cut (más rápido arriesga perder músculo y rendimiento) y quedarse en ±0,15 en mantenimiento. Con menos de 3 semanas de
 * mediciones (D-70) no hay tendencia y no se dice nada.
 */
export const PHASE_RATE: Record<Phase, [number, number]> = { bulk: [0.1, 0.5], cut: [-1, -0.25], maintain: [-0.15, 0.15] }

/** Con esta tendencia o más (en %/sem), el peso se parece a un bulk; con la contraria, a un cut. */
export const TREND_BULK = 0.15
export const TREND_CUT = -0.25

export type PhaseCheckStatus = 'on_track' | 'too_fast' | 'too_slow' | 'opposite' | 'drift'

/** Cambio semanal en % del peso (rate en kg/sem y último peso en kg). */
export const ratePct = (rateKg: number, kg: number): number => (rateKg / kg) * 100

export function phaseCheck(phase: Phase, pct: number): PhaseCheckStatus {
  const [lo, hi] = PHASE_RATE[phase]
  if (pct >= lo && pct <= hi) return 'on_track'
  if (phase === 'maintain') return 'drift'
  if (phase === 'bulk') return pct > hi ? 'too_fast' : pct >= 0 ? 'too_slow' : 'opposite'
  return pct < lo ? 'too_fast' : pct <= 0 ? 'too_slow' : 'opposite'
}

export const PHASE_CHECK_TEXT: Record<Phase, Record<Exclude<PhaseCheckStatus, 'on_track'>, string>> = {
  bulk: {
    too_fast: 'Subís más rápido que lo habitual para un bulk: el extra suele ser grasa más que músculo.',
    too_slow: 'Subís más lento que lo habitual para un bulk: si el rendimiento no progresa, tal vez falte comida.',
    opposite: 'Tu peso baja y la fase es Bulk: si querés ganar, falta comer más.',
    drift: '',
  },
  cut: {
    too_fast: 'Bajás más rápido que lo habitual para un cut: arriesgás perder músculo y rendimiento.',
    too_slow: 'Bajás más lento que lo habitual para un cut: puede ser que el déficit sea chico.',
    opposite: 'Tu peso sube y la fase es Cut: el déficit no se está dando.',
    drift: '',
  },
  maintain: {
    too_fast: '',
    too_slow: '',
    opposite: '',
    drift: 'Tu peso se mueve más de lo que se espera en mantenimiento.',
  },
}

/** Fase que parece indicar el peso: sube (bulk), baja (cut) o queda estable (mantenimiento). */
export function suggestPhase(pct: number): Phase {
  return pct >= TREND_BULK ? 'bulk' : pct <= TREND_CUT ? 'cut' : 'maintain'
}
