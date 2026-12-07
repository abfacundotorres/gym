import { exposuresOf, type ExerciseExposure } from '../../engine/history'
import { comebackFor, sessionLoadFactor, sessionSets } from '../../engine/comeback'
import { DEFAULT_RULES, type Rules } from '../../engine/rules'
import { deloadWeight } from '../../engine/periodization'
import { soreFactor, type Soreness } from '../../engine/soreness'
import { recommend, type Recommendation } from '../../engine/progression'
import { progressionWeight, validSets } from '../../engine/validity'
import { readinessLevel, suggestFewerSets } from '../../engine/readiness'
import type { Exercise, PlanItem, Session } from '../../engine/types'

/**
 * Recomendación de hoy para un ejercicio de la sesión: series planificadas, deload, día bajo y progresión.
 * Una sola fuente para la pantalla del ejercicio y la lista de la sesión.
 */
export function todaysRecommendation(
  ex: Exercise,
  session: Pick<Session, 'id' | 'date' | 'deload' | 'comebackDays' | 'readiness' | 'short' | 'offDay'>,
  planItem: PlanItem | undefined,
  history: Session[],
  kgPerBrick: number,
  rules: Rules = DEFAULT_RULES,
  /** Agujetas en el músculo de este ejercicio al empezar la sesión (D-90). */
  sore?: Soreness,
) {
  const deload = !!session.deload
  const comeback = comebackFor(session.comebackDays, rules)
  const factor = sessionLoadFactor(session, rules) // deload o vuelta: carga reducida y menos series; no se suman, gana la más fuerte
  const reduced = factor != null
  const offDay = !reduced && !!session.offDay
  const soreToday = reduced ? undefined : sore
  // Hoy no se suben cargas: sueño/energía bajos, llegar muy cansado o con resaca, o agujetas en el músculo (D-49, D-90).
  const lowDay = !reduced && (readinessLevel(session.readiness) === 'low' || offDay || soreToday != null)
  const holdReason: 'low' | 'offDay' | 'sore' | null = !lowDay ? null : soreToday != null ? 'sore' : offDay ? 'offDay' : 'low'
  const fewer = !reduced && (suggestFewerSets(session.readiness, session.short) || offDay || soreToday === 3)
  const fullSets = planItem?.sets ?? 3
  const plannedSets = sessionSets(session, fullSets, rules)
  const previous: ExerciseExposure[] = exposuresOf(history, ex.id, { before: session.date, excludeSessionId: session.id })
  const soreLoad = soreFactor(soreToday)
  const holdMessage = holdReason === 'sore'
    ? soreLoad ? `Agujetas: hoy ${soreLoad === 0.95 ? '5' : '10'} % menos de carga, mismas reps` : 'Agujetas: hoy no se suben cargas'
    : holdReason === 'offDay' ? 'Hoy mantené el peso: venís cansado' : undefined
  const baseRec = recommend(ex, reduced ? fullSets : plannedSets, previous, { kgPerBrick, range: planItem?.rangeOverride, hold: lowDay, ...(holdMessage ? { holdMessage } : {}) })
  let rec: Recommendation = baseRec
  if (!reduced && soreLoad && baseRec.held && baseRec.weight != null) {
    // Agujetas de 2 o más: se mantienen las reps de la última vez con menos carga (la sesión no es base de progresión).
    rec = { ...baseRec, weight: deloadWeight(ex, baseRec.weight, kgPerBrick, soreLoad) }
  }
  if (reduced) {
    // Deload: −10 % de la sugerencia. Vuelta tras una pausa: se parte del último peso de trabajo, sin la subida pendiente (no se
    // progresa al volver), con las mismas reps de la última vez; si no hay una última vez válida, como el deload.
    const last = comeback ? previous.at(-1) : undefined
    const valid = last ? validSets(last.item) : []
    const lastWeight = progressionWeight(valid, plannedSets)
    const lastReps = lastWeight == null ? [] : valid.filter((v) => v.weight === lastWeight).map((v) => Math.min(baseRec.repCap, v.reps))
    const fromLast = lastWeight != null && lastReps.length >= plannedSets
    rec = {
      ...baseRec,
      status: 'same',
      weight: deloadWeight(ex, fromLast ? lastWeight : baseRec.weight, kgPerBrick, baseRec.pain === 'dolor' ? Math.min(factor, 0.9) : factor), // un dolor la última vez (D-52) también baja: gana la reducción más fuerte
      targets: (fromLast ? lastReps : baseRec.targets).slice(0, plannedSets),
      fatigue: false,
      message: deload ? 'Deload' : `Vuelta tras ${comeback!.days} días`,
    }
  }
  return { deload, comeback, lowDay, holdReason, fewer, plannedSets, previous, rec }
}
