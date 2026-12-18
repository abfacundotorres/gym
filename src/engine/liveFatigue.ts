import { setCost } from './fatigue'
import { sessionProgress, sessionStats } from './session'
import { DEFAULT_RULES, type Rules } from './rules'
import type { Exercise, PlanDay, Session, SetEntry } from './types'

/**
 * Fatiga en vivo (D-121). Criterios míos, sin validar. Cada serie de trabajo suma el costo de su ejercicio (D-116) por un factor de cercanía
 * al fallo según el RIR cargado (0 → 1,5; 1 → 1,25; 2 → 1; 3 o más → 0,75; sin RIR → 1) y por 1,3 si fue rest-pause o drop. Con 4 o más series
 * hechas se proyecta cómo terminaría la sesión (lo hecho + lo que falta al ritmo de esfuerzo observado, acotado a 0,75–1,5) y se compara con
 * tu desgaste habitual en ese día (mediana de tus últimas sesiones, mínimo 4) o, sin eso, con el presupuesto de D-116.
 * Lo que falta se escala por cuánto del plan solés hacer en ese día (D-124). Solo informa y propone qué saltear: nada se saltea solo.
 */
export const LIVE_MIN_SETS = 4
export const LIVE_MIN_HISTORY = 4
export const LIVE_HISTORY_WINDOW = 6
export const LIVE_HIGH = 1.1
export const LIVE_OVER = 1.25
export const LIVE_RATIO: [number, number] = [0.75, 1.5]
export const LIVE_SPECIAL = 1.3

export function rirFactor(rir: number | undefined): number {
  if (rir == null) return 1
  return rir <= 0 ? 1.5 : rir === 1 ? 1.25 : rir === 2 ? 1 : 0.75
}

export function setLoad(ex: Pick<Exercise, 'primary' | 'secondary' | 'cardio'>, s: Pick<SetEntry, 'type' | 'rir' | 'flag'>): number {
  if (s.type !== 'W') return 0
  return setCost(ex) * rirFactor(s.rir) * (s.flag === 'rp' || s.flag === 'drop' ? LIVE_SPECIAL : 1)
}

export function sessionLoad(session: Pick<Session, 'items'>, exercises: Map<string, Exercise>): number {
  let total = 0
  for (const it of session.items) {
    const ex = exercises.get(it.exerciseId)
    if (!ex) continue
    for (const s of it.sets) total += setLoad(ex, s)
  }
  return total
}

/** Una sesión por id: la consulta por ejercicio de la pantalla devuelve la misma sesión una vez por cada ejercicio que comparte. */
const unique = (ss: Session[]): Session[] => [...new Map(ss.map((s) => [s.id, s])).values()]

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** Desgaste habitual de un día del plan: mediana de las últimas sesiones terminadas (sin deload ni vueltas), o null con menos de LIVE_MIN_HISTORY. */
export function usualLoad(past: Session[], planDayId: string, exercises: Map<string, Exercise>, excludeId?: string): number | null {
  const loads = unique(past)
    .filter((s) => s.planDayId === planDayId && !s.extra && s.status === 'finished' && !s.deload && s.comebackDays == null && s.id !== excludeId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, LIVE_HISTORY_WINDOW)
    .map((s) => sessionLoad(s, exercises))
  return loads.length >= LIVE_MIN_HISTORY ? median(loads) : null
}

/** Qué parte del plan (sin opcionales) solés hacer en ese día: mediana de series hechas sobre planificadas en tus últimas sesiones (mínimo LIVE_MIN_HISTORY), entre LIVE_COMPLETION_MIN y 1. */
export const LIVE_COMPLETION_MIN = 0.5
export function completionRate(past: Session[], plan: PlanDay | undefined, planDayId: string, excludeId?: string, rules: Rules = DEFAULT_RULES): number {
  if (!plan) return 1
  const rates = unique(past)
    .filter((s) => s.planDayId === planDayId && !s.extra && s.status === 'finished' && !s.deload && s.comebackDays == null && s.id !== excludeId)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, LIVE_HISTORY_WINDOW)
    .flatMap((s) => { const st = sessionStats(s, plan, rules); return st.plannedSets > 0 ? [st.doneSets / st.plannedSets] : [] })
  if (rates.length < LIVE_MIN_HISTORY) return 1
  return Math.min(1, Math.max(LIVE_COMPLETION_MIN, median(rates)))
}

export type LiveLevel = 'ok' | 'high' | 'over'
export interface LiveFatigue {
  used: number
  projected: number
  /** Con qué se compara: tu habitual en este día, o el presupuesto fijo. */
  reference: number
  usual: boolean
  level: LiveLevel
  /** Posición en la sesión de los ejercicios sin empezar, del último hacia atrás, cuyo salteo acerca la proyección a lo habitual (máximo 2). */
  trim: number[]
}

export function liveFatigue(
  session: Session,
  plan: PlanDay | undefined,
  exercises: Map<string, Exercise>,
  past: Session[],
  budget: number,
  rules: Rules = DEFAULT_RULES,
): LiveFatigue | null {
  const doneWork = session.items.reduce((n, it) => n + it.sets.filter((s) => s.type === 'W').length, 0)
  if (doneWork < LIVE_MIN_SETS) return null
  const used = sessionLoad(session, exercises)
  const prog = sessionProgress(session, plan, rules)
  const neutral = session.items.reduce((a, it) => a + (exercises.get(it.exerciseId) ? it.sets.filter((s) => s.type === 'W').length * setCost(exercises.get(it.exerciseId)!) : 0), 0)
  const ratio = neutral > 0 ? Math.min(LIVE_RATIO[1], Math.max(LIVE_RATIO[0], used / neutral)) : 1
  const optional = new Set(plan?.items.filter((i) => i.optional).map((i) => i.exerciseId))
  const remaining = session.items.map((it, i) => {
    const ex = exercises.get(it.exerciseId)
    if (!ex || it.skipped || optional.has(it.exerciseId) || (it.swappedFrom && optional.has(it.swappedFrom))) return 0
    return Math.max(0, prog.items[i]!.target - prog.items[i]!.done) * setCost(ex) * ratio
  })
  const completion = completionRate(past, plan, session.planDayId, session.id, rules)
  const projected = used + remaining.reduce((a, x) => a + x, 0) * completion
  const usualRef = usualLoad(past, session.planDayId, exercises, session.id)
  const reference = usualRef ?? budget
  const level: LiveLevel = projected > reference * LIVE_OVER ? 'over' : projected > reference * LIVE_HIGH ? 'high' : 'ok'
  const trim: number[] = []
  if (level !== 'ok') {
    let p = projected
    for (let i = session.items.length - 1; i >= 0 && trim.length < 2 && p > reference * LIVE_HIGH; i--) {
      const it = session.items[i]!
      if (remaining[i]! > 0 && it.sets.length === 0) { trim.push(i); p -= remaining[i]! * completion }
    }
  }
  return { used, projected, reference, usual: usualRef != null, level, trim }
}
