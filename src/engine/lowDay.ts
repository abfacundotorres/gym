import { daysBetween, type ISODate } from './dates'
import { factorEffect } from './factors'
import type { ExerciseExposure } from './history'
import { comparableKg } from './load'
import { deloadWeight } from './periodization'
import { recommend, setsToProgress, type Recommendation } from './progression'
import { readinessLevel } from './readiness'
import type { Exercise, Session } from './types'
import { progressionWeight, validSets } from './validity'

/**
 * Un día flojo no baja el peso de referencia (D-136): si la última vez llegaste mal y usaste menos peso, la sugerencia parte de la
 * última sesión normal. Umbrales criterio mío, sin validar.
 */
/** Más días flojos seguidos que estos con menos peso ya no son la excepción: vale el peso más bajo. */
export const LOW_MAX_SKIP = 3
/** Con la sesión normal a más de estos días, se arranca un 10 % más abajo; a más de `LOW_MAX_DAYS`, no se usa. */
export const LOW_EASE_DAYS = 28
export const LOW_MAX_DAYS = 56
export const LOW_EASE_FACTOR = 0.9

/** Día flojo: sueño y energía bajos, "a duras penas", o un factor del día de los que ya frenan las subidas (D-95). El calor y el poco tiempo solos no. */
export function isLowDay(s: Pick<Session, 'readiness' | 'offDay' | 'factors'>): boolean {
  return !!s.offDay || readinessLevel(s.readiness) === 'low' || factorEffect(s.factors).hold
}

type LoadEx = Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment' | 'range'>

/** Cuántas exposiciones del final hay que saltear para llegar a la última normal, o 0 si no corresponde. */
export function lowDaysToSkip(ex: LoadEx, targetSets: number, history: ExerciseExposure[], today: ISODate, kgPerBrick: number): number {
  let n = 0
  while (n < history.length && history[history.length - 1 - n]!.low) n++
  const ref = history[history.length - 1 - n]
  if (n === 0 || n > LOW_MAX_SKIP || !ref || daysBetween(ref.date, today) > LOW_MAX_DAYS) return 0
  // Si hubo molestia o dolor, manda esa regla (D-52): la última vez no se saltea.
  if (history.slice(-n).some((h) => h.item.pain)) return 0
  const kg = (h: ExerciseExposure) => comparableKg(ex, progressionWeight(validSets(h.item), setsToProgress(targetSets)), kgPerBrick)
  const low = kg(history.at(-1)!)
  const normal = kg(ref)
  return low != null && normal != null && low < normal ? n : 0
}

/** `recommend`, pero partiendo de la última sesión normal cuando lo último fue un día flojo con menos peso. */
export function recommendFromNormal(
  ex: LoadEx,
  targetSets: number,
  history: ExerciseExposure[],
  opts: Parameters<typeof recommend>[3] & { today: ISODate },
): Recommendation {
  const n = lowDaysToSkip(ex, targetSets, history, opts.today, opts.kgPerBrick)
  if (n === 0) return recommend(ex, targetSets, history, opts)
  const normal = history.slice(0, -n)
  const ref = normal.at(-1)!
  const skippedLow = { date: history.at(-1)!.date }
  const eased = daysBetween(ref.date, opts.today) > LOW_EASE_DAYS
  if (!eased) return { ...recommend(ex, targetSets, normal, opts), skippedLow }
  // Pasó tiempo: las reps de aquella vez con algo menos de peso, sin pasar por debajo de lo que hiciste el día flojo.
  const { held: _h, message: _m, ...rec } = recommend(ex, targetSets, normal, { ...opts, hold: true })
  const refWeight = progressionWeight(validSets(ref.item), setsToProgress(targetSets))
  const lowWeight = progressionWeight(validSets(history.at(-1)!.item), setsToProgress(targetSets))!
  const { note: _n, bigJumpPct: _b, ...rest } = rec
  return {
    ...rest,
    status: 'same',
    weight: Math.max(lowWeight, deloadWeight(ex, rec.pain ? rec.weight : refWeight, opts.kgPerBrick, LOW_EASE_FACTOR)!),
    fatigue: false,
    message: 'Volvé de a poco a tu peso normal',
    ...(opts.hold ? { held: true } : {}),
    skippedLow: { ...skippedLow, eased: true },
  }
}
