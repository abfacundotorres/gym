import { exposuresOf, type ExerciseExposure } from '../../engine/history'
import { comebackFor, sessionLoadFactor, sessionSets } from '../../engine/comeback'
import { DEFAULT_RULES, type Rules } from '../../engine/rules'
import { deloadWeight } from '../../engine/periodization'
import { factorEffect, factorsText } from '../../engine/factors'
import { soreFactor, type Soreness } from '../../engine/soreness'
import { isLowDay, recommendFromNormal } from '../../engine/lowDay'
import { recommend, type Recommendation } from '../../engine/progression'
import { progressionWeight, validSets } from '../../engine/validity'
import { readinessLevel, suggestFewerSets } from '../../engine/readiness'
import type { Exercise, PlanItem, Session } from '../../engine/types'

/** Reps objetivo para `n` series a partir de las de la progresión: las que faltan repiten la última, las que sobran se descartan. */
export function fitTargets(targets: number[], n: number): number[] {
  return Array.from({ length: n }, (_, i) => targets[i] ?? targets.at(-1)!)
}

/**
 * Recomendación de hoy para un ejercicio de la sesión: series planificadas, deload, día bajo y progresión.
 * Una sola fuente para la pantalla del ejercicio y la lista de la sesión.
 */
export function todaysRecommendation(
  ex: Exercise,
  session: Pick<Session, 'id' | 'date' | 'deload' | 'comebackDays' | 'readiness' | 'short' | 'offDay' | 'setsDelta' | 'timeCap' | 'extras' | 'factors' | 'lightDeload'>,
  planItem: PlanItem | undefined,
  history: Session[],
  kgPerBrick: number,
  rules: Rules = DEFAULT_RULES,
  /** Agujetas en el músculo de este ejercicio al empezar la sesión (D-90). */
  sore?: Soreness,
) {
  const deload = !!session.deload
  const comeback = comebackFor(session.comebackDays, rules)
  // Deload liviano (D-100): este ejercicio baja solo las series; con una vuelta tras una pausa manda la reducción de la vuelta, y con un modo de deload que elegiste (más liviano, semana sin pesas), el de ese modo.
  const light = !!session.deload && (session.lightDeload?.includes(ex.id) || (!!planItem && !!session.lightDeload?.includes(planItem.exerciseId))) && session.comebackDays == null && rules.deloadMode === 'standard'
  const factor = light ? 1 : sessionLoadFactor(session, rules) // deload o vuelta: carga reducida y menos series; no se suman, gana la más fuerte
  const reduced = factor != null
  const offDay = !reduced && !!session.offDay
  const soreToday = reduced ? undefined : sore
  const fx = factorEffect(session.factors)
  const factorHold = !reduced && fx.hold
  // Hoy no se suben cargas: sueño/energía bajos, llegar a duras penas, o agujetas en el músculo (D-49, D-90).
  const lowDay = !reduced && (readinessLevel(session.readiness) === 'low' || offDay || factorHold || soreToday != null)
  const holdReason: 'low' | 'offDay' | 'sore' | 'factor' | null = !lowDay ? null : soreToday != null ? 'sore' : offDay ? 'offDay' : factorHold ? 'factor' : 'low'
  const fewer = !reduced && (suggestFewerSets(session.readiness, session.short) || offDay || (!reduced && fx.fewer) || soreToday === 3)
  const fullSets = planItem?.sets ?? session.extras?.[ex.id] ?? 3
  const plannedSets = sessionSets(session, fullSets, rules, planItem?.exerciseId)
  // La progresión se decide con las series del plan, no con la de más o de menos de hoy (D-93): si no, una serie extra hoy se leería como "sin datos suficientes".
  const progressionSets = sessionSets({ ...(session.deload ? { deload: true } : {}), ...(session.comebackDays != null ? { comebackDays: session.comebackDays } : {}) }, fullSets, rules)
  const previous: ExerciseExposure[] = exposuresOf(history, ex.id, { before: session.date, excludeSessionId: session.id })
  const soreLoad = soreFactor(soreToday)
  const holdMessage = holdReason === 'sore'
    ? soreLoad ? `Agujetas: hoy ${soreLoad === 0.95 ? '5' : '10'} % menos de carga, mismas reps` : 'Agujetas: hoy no se suben cargas'
    : holdReason === 'offDay' ? 'Hoy mantené el peso: venís cansado' : holdReason === 'factor' ? 'Hoy mantené el peso: ' + factorsText(session.factors ?? []) : undefined
  const recOpts = { kgPerBrick, range: planItem?.rangeOverride, hold: lowDay, ...(holdMessage ? { holdMessage } : {}) }
  // Un día flojo no baja el peso de referencia (D-136). Si hoy también llegás mal, o con carga reducida, se parte de lo último que hiciste.
  const progressed = reduced || isLowDay(session)
    ? recommend(ex, reduced ? fullSets : progressionSets, previous, recOpts)
    : recommendFromNormal(ex, progressionSets, previous, { ...recOpts, today: session.date })
  const baseRec = !reduced && progressed.targets.length > 0 && progressed.targets.length !== plannedSets ? { ...progressed, targets: fitTargets(progressed.targets, plannedSets) } : progressed
  let rec: Recommendation = baseRec
  if (!reduced && soreLoad && baseRec.held && baseRec.weight != null) {
    // Agujetas de 2 o más: se mantienen las reps de la última vez con menos carga (la sesión no es base de progresión).
    rec = { ...baseRec, weight: deloadWeight(ex, baseRec.weight, kgPerBrick, soreLoad) }
  }
  if (reduced) {
    // Deload: −10 % de la sugerencia. Vuelta tras una pausa: se parte del último peso de trabajo, sin la subida pendiente (no se
    // progresa al volver), con las mismas reps de la última vez; si no hay una última vez válida, como el deload.
    const last = comeback || light ? previous.at(-1) : undefined
    const valid = last ? validSets(last.item) : []
    const lastWeight = progressionWeight(valid, plannedSets)
    const lastReps = lastWeight == null ? [] : valid.filter((v) => v.weight === lastWeight).map((v) => Math.min(baseRec.repCap, v.reps))
    const fromLast = lastWeight != null && lastReps.length >= plannedSets
    rec = {
      ...baseRec,
      status: 'same',
      weight: (() => {
        const f = baseRec.pain === 'dolor' ? Math.min(factor, 0.9) : factor
        const w = fromLast ? lastWeight : baseRec.weight
        return f >= 1 ? w : deloadWeight(ex, w, kgPerBrick, f)
      })(), // un dolor la última vez (D-52) también baja: gana la reducción más fuerte
      targets: (fromLast ? lastReps : baseRec.targets).slice(0, plannedSets),
      fatigue: false,
      message: light ? 'Deload liviano: mismo peso' : deload ? 'Deload' : `Vuelta tras ${comeback!.days} días`,
    }
  }
  return { deload, light, comeback, heat: !reduced && fx.heat, lowDay, holdReason, fewer, plannedSets, previous, rec }
}
