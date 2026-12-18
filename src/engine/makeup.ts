import { sessionSets } from './comeback'
import type { ISODate } from './dates'
import { daysBetween } from './dates'
import { DEFAULT_RULES, type Rules } from './rules'
import type { PlanDay, Session } from './types'

/**
 * Sesión extra (D-130): qué quedó sin hacer. Un ejercicio del plan (sin contar los opcionales) está pendiente si se salteó o si tiene menos series
 * de trabajo que las planificadas ese día (con deload, vuelta y ajustes de hoy incluidos). Una variante elegida en su lugar cuenta como el original.
 * Se ofrece partir de la última sesión del plan terminada en los últimos `MAKEUP_DAYS` días.
 */
export const MAKEUP_DAYS = 7

export function pendingExercises(session: Session, plan: PlanDay, rules: Rules = DEFAULT_RULES): string[] {
  return plan.items
    .filter((p) => !p.optional)
    .filter((p) => {
      const rows = session.items.filter((i) => i.exerciseId === p.exerciseId || i.swappedFrom === p.exerciseId)
      const done = rows.reduce((n, r) => n + (r.skipped ? 0 : r.sets.filter((s) => s.type === 'W').length), 0)
      return done < sessionSets(session, p.sets, rules, p.exerciseId)
    })
    .map((p) => p.exerciseId)
}

export interface MakeupBase { sessionId: string; planDayId: string; date: ISODate; pending: string[] }

/** La sesión del plan terminada más reciente (en los últimos 7 días) que dejó algo pendiente, o null. */
export function makeupBase(sessions: Session[], planDays: PlanDay[], today: ISODate, rules: Rules = DEFAULT_RULES): MakeupBase | null {
  const recent = sessions
    .filter((s) => s.status === 'finished' && !s.extra && s.date <= today && daysBetween(s.date, today) <= MAKEUP_DAYS)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.startedAt ?? 0) - (a.startedAt ?? 0))
  for (const s of recent) {
    const plan = planDays.find((p) => p.id === s.planDayId)
    if (!plan) continue
    const pending = pendingExercises(s, plan, rules)
    return pending.length ? { sessionId: s.id, planDayId: plan.id, date: s.date, pending } : null
  }
  return null
}
