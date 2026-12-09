import { factorEffect } from './factors'
import type { Session } from './types'

/**
 * Largo adaptativo del próximo bloque (D-107). El largo de acumulación no es fijo: si el bloque terminó cargado de fatiga conviene uno
 * más corto, y si salió parejo y con margen, uno más largo. Se mueve de a **una semana** y siempre entre 4 y 6 (los bloques de 3 u 8
 * se eligen a mano en Plan → Editar). Es una sugerencia que se puede cambiar antes de empezar; criterio mío, sin validar.
 */
export const BLOCK_MIN = 4
export const BLOCK_MAX = 6
/** Estancados (o en baja) en esta parte o más de los ejercicios evaluables del plan: es el mismo umbral del deload sugerido (D-05). */
export const BLOCK_STALLED_SHARE = 0.4
/** Sesiones con "vengo a duras penas" o un factor que frena (dormí mal, enfermo…) en esta parte o más del bloque. */
export const BLOCK_OFF_SHARE = 0.25
export const BLOCK_LOW_READINESS = 2.5
/** Para alargar: sin estancados relevantes, buena readiness, PRs y datos suficientes. */
export const BLOCK_LONGER_STALLED = 0.2
export const BLOCK_LONGER_READINESS = 3.5
export const BLOCK_LONGER_PRS = 3
export const BLOCK_MIN_SESSIONS = 6

export type BlockReason = 'early_deload' | 'low_readiness' | 'off_days' | 'stalled' | 'smooth'
export interface BlockAdvice { weeks: number; reasons: BlockReason[] }

export interface BlockInput {
  /** Semanas de acumulación del bloque que termina. */
  current: number
  /** El deload se adelantó (D-85): el bloque se cortó antes. */
  deloadEarly: boolean
  /** Sesiones terminadas de acumulación del bloque. */
  sessions: Pick<Session, 'offDay' | 'factors'>[]
  /** Semanas distintas con al menos una sesión en acumulación. */
  weeksDone: number
  /** Estancados o en baja sobre ejercicios evaluables del plan (0 a 1). */
  stalledShare: number
  /** Promedio de sueño y energía de las últimas 3 sesiones; null si no hay. */
  readinessAvg: number | null
  prs: number
}

export function blockAdvice(i: BlockInput): BlockAdvice {
  const off = i.sessions.filter((s) => s.offDay || factorEffect(s.factors).hold).length
  const offShare = i.sessions.length ? off / i.sessions.length : 0
  const shorter: BlockReason[] = []
  if (i.deloadEarly) shorter.push('early_deload')
  if (i.readinessAvg != null && i.readinessAvg <= BLOCK_LOW_READINESS) shorter.push('low_readiness')
  if (i.sessions.length >= BLOCK_MIN_SESSIONS && offShare >= BLOCK_OFF_SHARE) shorter.push('off_days')
  if (i.stalledShare >= BLOCK_STALLED_SHARE) shorter.push('stalled')
  if (shorter.length) return { weeks: Math.max(BLOCK_MIN, i.current - 1), reasons: shorter }
  const smooth =
    i.sessions.length >= BLOCK_MIN_SESSIONS && i.weeksDone >= i.current && offShare === 0 && i.stalledShare < BLOCK_LONGER_STALLED &&
    (i.readinessAvg == null || i.readinessAvg >= BLOCK_LONGER_READINESS) && i.prs >= BLOCK_LONGER_PRS
  return smooth ? { weeks: Math.min(BLOCK_MAX, i.current + 1), reasons: ['smooth'] } : { weeks: i.current, reasons: [] }
}

export const BLOCK_REASON_TEXT: Record<BlockReason, string> = {
  early_deload: 'tuviste que adelantar el deload',
  low_readiness: 'venías con poco sueño y energía',
  off_days: 'varias sesiones llegaste a duras penas',
  stalled: 'muchos ejercicios se estancaron',
  smooth: 'el bloque salió parejo, con PRs y sin estancados',
}
