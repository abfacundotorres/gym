import { addDays, weekStart, type ISODate } from './dates'
import { fatigueIssues } from './fatigue'
import { ADAPT_DAYS, kcalAdjustment } from './nutrition'
import { MIN_SETS } from './planBuilder'
import { weeklyRate, weeklySeries, type Bodyweight } from './bodyweight'
import type { Exercise, Phase, PlanDay, Session, Settings } from './types'

/**
 * Revisión semanal que ejecuta (D-122). Junta lo que ya miran otros módulos y lo vuelve **hasta 3 cambios concretos**, cada uno aplicable
 * con un toque (o ignorable por esta semana). Por orden de confianza: 1) pasar a opcional un ejercicio que salteás seguido (sale de lo que
 * hacés, D-116); 2) recortar una serie del último ejercicio de un día pasado de presupuesto (D-116; no si ya se propone pasarlo a opcional ni
 * si queda por debajo de MIN_SETS); 3) ajustar calorías según tu peso (D-117; solo se aplica si anotaste tus calorías). Sin cambios que valgan
 * la pena, la respuesta correcta es no tocar nada. Criterio mío, sin validar; nada se aplica solo.
 */
export const MAX_ACTIONS = 3

export type ReviewAction =
  | { kind: 'make_optional'; key: string; planDayId: string; dayName: string; exerciseId: string }
  | { kind: 'trim_sets'; key: string; planDayId: string; dayName: string; exerciseId: string; from: number; to: number }
  | { kind: 'kcal'; key: string; delta: number; /** Calorías nuevas si anotaste las de hoy; null si no hay a qué sumarle. */ next: number | null }

export interface ReviewInput {
  planDays: PlanDay[]
  exercises: Map<string, Exercise>
  sessions: Session[]
  phase: Phase | undefined
  bodyweights: Pick<Bodyweight, 'date' | 'kg'>[]
  nutrition: Settings['nutrition']
  /** Claves de acciones que ya ignoraste esta semana. */
  dismissed: Set<string>
}

export function weeklyActions(i: ReviewInput): ReviewAction[] {
  const out: ReviewAction[] = []
  const issues = fatigueIssues(i.planDays, i.exercises, i.sessions)
  const optional = new Set<string>()
  for (const t of issues) {
    if (t.kind !== 'often_skipped') continue
    optional.add(`${t.dayId}:${t.exerciseId}`)
    out.push({ kind: 'make_optional', key: `opt:${t.dayId}:${t.exerciseId}`, planDayId: t.dayId, dayName: t.dayName, exerciseId: t.exerciseId })
  }
  for (const t of issues) {
    if (t.kind !== 'over_budget' || optional.has(`${t.dayId}:${t.trimExerciseId}`)) continue
    const item = i.planDays.find((d) => d.id === t.dayId)?.items.find((x) => x.exerciseId === t.trimExerciseId)
    if (!item || item.sets <= MIN_SETS) continue
    out.push({ kind: 'trim_sets', key: `trim:${t.dayId}:${t.trimExerciseId}`, planDayId: t.dayId, dayName: t.dayName, exerciseId: t.trimExerciseId, from: item.sets, to: item.sets - 1 })
  }
  const last = [...i.bodyweights].sort((a, b) => a.date.localeCompare(b.date)).at(-1)
  if (i.phase && last) {
    const from = i.nutrition ? addDays(i.nutrition.since, ADAPT_DAYS) : null
    const rate = weeklyRate(weeklySeries(from ? i.bodyweights.filter((b) => b.date >= from) : i.bodyweights))
    const adj = rate == null ? 0 : kcalAdjustment(i.phase, rate, last.kg)
    if (adj !== 0) out.push({ kind: 'kcal', key: 'kcal', delta: adj, next: i.nutrition ? i.nutrition.kcal + adj : null })
  }
  return out.filter((a) => !i.dismissed.has(a.key)).slice(0, MAX_ACTIONS)
}

export const reviewKey = (today: ISODate, actionKey: string) => `review:${weekStart(today)}:${actionKey}`
