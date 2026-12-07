import { addDays, type ISODate } from './dates'
import { exposuresOf } from './history'
import type { Soreness } from './soreness'
import type { Exercise, Session } from './types'
import { setsAtOneWeight } from './validity'

/**
 * Series de la semana según cómo viene el músculo (D-93). Diseño propio, pensado para 3 días pesados: **no se acumula de una semana a
 * la otra**. Cada sesión parte de las series del plan y, mirando lo que respondiste la última vez y cómo llegás hoy, puede sumar una
 * (hasta RAMP_MAX_SETS) o sacar una (hasta RAMP_MIN_SETS).
 */
export const RAMP_MAX_SETS = 3
export const RAMP_MIN_SETS = 2
/** Hasta cuántos días atrás vale lo que respondiste de un músculo. */
export const RAMP_LOOKBACK_DAYS = 10
/** Se empieza a ajustar desde la segunda semana del bloque: la primera es el punto de partida del plan. */
export const RAMP_FIRST_WEEK = 2

export interface RampFeedback { work?: 1 | 2 | 3; pump?: 1 | 2 | 3 }

/** Lo último que respondiste de los músculos primarios del ejercicio: la carga más pesada y el pump más bajo. */
export function recentFeedback(ex: Pick<Exercise, 'primary'>, sessions: Pick<Session, 'date' | 'status' | 'feedback'>[], today: ISODate): RampFeedback | null {
  const since = addDays(today, -RAMP_LOOKBACK_DAYS)
  const recent = sessions
    .filter((s) => s.status === 'finished' && s.feedback && s.date >= since && s.date < today)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  for (const s of recent) {
    const fs = ex.primary.flatMap((m) => (s.feedback?.[m] ? [s.feedback[m]!] : []))
    if (!fs.length) continue
    const works = fs.flatMap((f) => (f.work != null ? [f.work] : []))
    const pumps = fs.flatMap((f) => (f.pump != null ? [f.pump] : []))
    if (!works.length && !pumps.length) continue
    return { ...(works.length ? { work: Math.max(...works) as 1 | 2 | 3 } : {}), ...(pumps.length ? { pump: Math.min(...pumps) as 1 | 2 | 3 } : {}) }
  }
  return null
}

export interface RampInput {
  ex: Pick<Exercise, 'id' | 'primary' | 'cardio'>
  /** Series del plan para este ejercicio. */
  planned: number
  /** Semana de acumulación de hoy (1 = primera); null en deload, vuelta tras una pausa o sin bloque. */
  week: number | null
  /** Sesiones terminadas (con feedback y series). */
  sessions: Session[]
  today: ISODate
  sore?: Soreness
  offDay?: boolean
}

/**
 * +1, 0 o −1 serie para hoy.
 * Suma una si: la carga de la última vez no fue "pesada", el pump fue bueno (bien o mucho), hoy no tenés agujetas ni llegás a duras penas,
 * y las dos últimas veces completaste las series que tenías. Saca una si: la carga fue "pesada" y hoy seguís con agujetas (bastante o mucho)
 * o llegás a duras penas. Sin respuestas, no cambia nada.
 */
export function rampDelta(i: RampInput): -1 | 0 | 1 {
  if (i.week == null || i.week < RAMP_FIRST_WEEK || i.ex.cardio) return 0
  const fb = recentFeedback(i.ex, i.sessions, i.today)
  if (!fb) return 0
  const tired = (i.sore != null && i.sore >= 2) || !!i.offDay
  if (fb.work === 3 && tired && i.planned > RAMP_MIN_SETS) return -1
  if (fb.work !== 3 && fb.pump != null && fb.pump >= 2 && i.sore == null && !i.offDay && i.planned < RAMP_MAX_SETS) {
    const last2 = exposuresOf(i.sessions, i.ex.id, { before: i.today }).slice(-2)
    if (last2.length === 2 && last2.every((e) => setsAtOneWeight(e.item) >= i.planned)) return 1
  }
  return 0
}
