import { z } from 'zod'
import { exercise, session } from '../data/schemas'
import { CATALOG } from '../engine/catalog'
import type { Exercise, Session } from '../engine/types'

/**
 * Lo único que sale del celular hacia el servidor (C-04). Es una lista de lo permitido: un campo nuevo no viaja hasta que se agregue acá.
 * Nada de salud ni texto libre del alumno: ni molestias, agujetas, sueño, energía, factores del día, cómo llegó, pump, notas o zonas,
 * ni `setsDelta` (sale de las agujetas). El servidor valida con estos mismos esquemas, así que descarta lo que no esté aunque se lo manden.
 */
const item = session.shape.items.element
const set = item.shape.sets.element

export const sharedExercise = exercise.pick({
  id: true, name: true, family: true, unit: true, barKg: true, sledKg: true, repsPerLeg: true, cardio: true,
  primary: true, secondary: true, range: true, increment: true, restSec: true, warmup: true, archived: true,
})
export const sharedSession = session.pick({
  date: true, planDayId: true, deload: true, comebackDays: true, short: true, lightDeload: true, targetRir: true,
  extra: true, extras: true, startedAt: true, finishedAt: true, source: true, exerciseIds: true,
}).extend({
  id: z.string().min(1).max(80),
  status: z.literal('finished'),
  items: z.array(item.pick({ exerciseId: true, skipped: true, swappedFrom: true, confidence: true, targetRir: true, group: true }).extend({
    sets: z.array(set.pick({ id: true, type: true, weight: true, reps: true, minutes: true, flag: true, repsBeforePause: true, rir: true, doneAt: true, restSec: true })),
  })),
})
export type SharedSession = z.infer<typeof sharedSession>
export type SharedExercise = z.infer<typeof sharedExercise>

export const shareSession = (s: Session): SharedSession => sharedSession.parse(s)
export const shareExercise = (e: Exercise): SharedExercise => sharedExercise.parse(e)

/** Vuelta a los tipos de la app. El bloque no viaja: queda como historial, sin bloque. */
export const toSession = (s: SharedSession): Session => ({ ...s, note: '', mesocycleId: null }) as Session
/** La aclaración de seguridad no viaja (el alumno puede haberla escrito): se repone la del catálogo. */
export function toExercise(e: SharedExercise): Exercise {
  const safetyNote = CATALOG.find((c) => c.id === e.id)?.safetyNote
  return { ...e, ...(safetyNote ? { safetyNote } : {}) } as Exercise
}
