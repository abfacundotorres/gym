import { formatDDMM, type ISODate } from './dates'
import { formatRest, num } from './format'
import { averageRest } from './rest'
import { activeMinutes } from './sessionTime'
import { UNIT_SHORT } from './load'
import type { Exercise, PlanDay, Session, SessionItem, SetEntry } from './types'
import { effectiveSets } from './volume'
import { sessionSets } from './comeback'
import { DEFAULT_RULES, type Rules } from './rules'

export interface Exposure { date: ISODate; sessionId: string; item: SessionItem }

/** Última vez que se hizo el ejercicio (con al menos una serie), antes de `beforeDate`. */
export function lastExposure(sessions: Session[], exerciseId: string, beforeDate: ISODate, excludeSessionId?: string): Exposure | null {
  let best: Exposure | null = null
  for (const s of sessions) {
    if (s.id === excludeSessionId || s.date > beforeDate) continue
    if (s.date === beforeDate && s.status === 'in_progress') continue
    const item = s.items.find((i) => i.exerciseId === exerciseId && !i.skipped && i.sets.length > 0)
    if (item && (!best || s.date > best.date)) best = { date: s.date, sessionId: s.id, item }
  }
  return best
}

/** "25×8", "25×12 rp(8)", "20×4 drop", "12,5×—". Aproximaciones con prefijo "A ". */
export function formatSet(set: SetEntry): string {
  if (set.minutes != null) return `${num(set.minutes)} min`
  const w = set.weight == null ? '—' : num(set.weight)
  const r = set.reps == null ? '—' : String(set.reps)
  let s = `${w}×${r}`
  if (set.flag === 'rp') s += set.repsBeforePause != null ? ` rp(${set.repsBeforePause})` : ' rp'
  else if (set.flag) s += ` ${set.flag}`
  if (set.rir != null) s += ` @${set.rir}`
  return set.type === 'A' ? `A ${s}` : s
}

/** Ejercicios del día: los opcionales van al final y con poco tiempo se omiten (D-53). */
export function newSessionItems(plan: PlanDay, short = false): SessionItem[] {
  const item = (i: PlanDay['items'][number]): SessionItem => ({ exerciseId: i.exerciseId, sets: [] })
  return plan.items.filter((i) => !i.optional).map(item).concat(short ? [] : plan.items.filter((i) => i.optional).map(item))
}

/** En una sesión extra (o ajustada al tiempo, D-141) solo cuentan los ejercicios que quedaron en la sesión; en una normal, todos los del plan. */
const inSession = (s: Session, exerciseId: string) => (!s.extra && !s.timeCap) || s.items.some((i) => i.exerciseId === exerciseId || i.swappedFrom === exerciseId)

/**
 * Saca un ejercicio de la sesión (D-131), por ejemplo uno que se duplicó sin querer. Solo si no tiene series cargadas (si las tiene, primero se borran).
 * Si era parte de una superserie que queda con menos de 2, se deshace. Devuelve la sesión nueva, o null si no se puede.
 */
export function removeSessionItem(session: Session, index: number): Session | null {
  const it = session.items[index]
  if (!it || it.sets.length > 0) return null
  let items = session.items.filter((_, i) => i !== index)
  if (it.group && items.filter((x) => x.group === it.group).length < 2) items = items.map((x) => { if (x.group !== it.group) return x; const { group: _g, ...rest } = x; return rest })
  const exerciseIds = [...new Set(items.map((i) => i.exerciseId))]
  const next: Session = { ...session, items, exerciseIds }
  if (session.extras && !exerciseIds.includes(it.exerciseId) && it.exerciseId in session.extras) {
    const { [it.exerciseId]: _e, ...rest } = session.extras
    if (Object.keys(rest).length) next.extras = rest
    else delete next.extras
  }
  return next
}

export interface ItemProgress { done: number; target: number; complete: boolean }
export interface SessionProgress {
  items: ItemProgress[]
  doneSets: number
  totalSets: number
  /** Primer ejercicio sin salteo ni completar, o null si no queda ninguno. */
  currentIndex: number | null
}

/** Avance de la sesión: series efectivas hechas contra las planificadas por ejercicio (deload incluido) y cuál sigue. */
export function sessionProgress(session: Session, plan: PlanDay | undefined, rules: Rules = DEFAULT_RULES): SessionProgress {
  const planned = new Map(plan?.items.filter((i) => inSession(session, i.exerciseId)).map((i) => [i.exerciseId, sessionSets(session, i.sets, rules, i.exerciseId)]) ?? [])
  for (const [id, n] of Object.entries(session.extras ?? {})) if (!planned.has(id)) planned.set(id, n)
  const items = session.items.map((it): ItemProgress => {
    const target = planned.get(it.exerciseId) ?? (it.swappedFrom ? planned.get(it.swappedFrom) : undefined) ?? 0
    const done = it.sets.filter((s) => s.type === 'W').length
    return { done, target, complete: target > 0 && done >= target }
  })
  const currentIndex = session.items.findIndex((it, i) => !it.skipped && !items[i]!.complete)
  return {
    items,
    doneSets: items.reduce((n, p) => n + Math.min(p.done, p.target || p.done), 0),
    totalSets: items.reduce((n, p) => n + p.target, 0),
    currentIndex: currentIndex < 0 ? null : currentIndex,
  }
}

export interface SessionStats {
  plannedSets: number
  doneSets: number
  exercisesDone: number
  exercisesPlanned: number
  minutes: number | null
}

export function sessionStats(session: Session, plan: PlanDay | undefined, rules: Rules = DEFAULT_RULES): SessionStats {
  const planned = new Map(plan?.items.filter((i) => !i.optional && inSession(session, i.exerciseId)).map((i) => [i.exerciseId, sessionSets(session, i.sets, rules, i.exerciseId)]) ?? [])
  for (const [id, n] of Object.entries(session.extras ?? {})) if (!planned.has(id)) planned.set(id, n)
  const plannedFor = (it: SessionItem) => planned.get(it.exerciseId) ?? (it.swappedFrom ? planned.get(it.swappedFrom) : undefined)
  let doneSets = 0
  for (const it of session.items) doneSets += effectiveSets(it)
  return {
    plannedSets: [...planned.values()].reduce((a, b) => a + b, 0),
    doneSets,
    exercisesPlanned: planned.size,
    exercisesDone: session.items.filter((it) => plannedFor(it) != null && it.sets.some((s) => s.type === 'W')).length,
    minutes: session.finishedAt ? activeMinutes(session) : null,
  }
}

/** Resumen compacto para pegar en un chat. */
export function summaryText(session: Session, plan: PlanDay | undefined, exercises: Map<string, Exercise>): string {
  const lines: string[] = []
  lines.push(`${session.extra ? 'Sesión extra' : (plan?.name ?? session.planDayId)} — ${formatDDMM(session.date)}${session.deload ? ' (deload)' : session.comebackDays != null ? ' (vuelta)' : ''}`)
  if (session.readiness) lines.push(`Sueño ${session.readiness.sleep}/5 · Energía ${session.readiness.energy}/5`)
  for (const it of session.items) {
    const ex = exercises.get(it.exerciseId)
    const name = ex?.name ?? it.exerciseId
    if (it.skipped) {
      lines.push(`${name}: salteado`)
      continue
    }
    const w = it.sets.filter((s) => s.type === 'W')
    if (!w.length) continue
    const unit = ex && ex.unit !== 'total' && ex.unit !== 'minutes' ? ` (${UNIT_SHORT[ex.unit]})` : ''
    const swap = it.swappedFrom ? ` [en vez de ${exercises.get(it.swappedFrom)?.name ?? it.swappedFrom}]` : ''
    const rest = averageRest(w)
    lines.push(`${name}${unit}${swap}${it.pain ? ` [${it.pain}]` : ''}: ${w.map(formatSet).join(', ')}${rest != null ? ` · desc. ~${formatRest(rest)}` : ''}${it.note ? ` — ${it.note}` : ''}`)
  }
  if (session.note) lines.push(`Nota: ${session.note}`)
  return lines.join('\n')
}



export interface RirCoverage { withRir: number; total: number }

/**
 * Cuántos de los ejercicios que se trabajaron en la sesión (con alguna serie efectiva, sin salteados ni cardio) tienen el RIR
 * cargado en alguna serie efectiva (D-79). Sin RIR, los avisos de fallo (D-75) y parte de la progresión (D-51) no tienen en qué basarse.
 */
export function rirCoverage(session: Pick<Session, 'items'>, exercises?: Map<string, Exercise>): RirCoverage {
  let total = 0
  let withRir = 0
  for (const it of session.items) {
    if (it.skipped || exercises?.get(it.exerciseId)?.unit === 'minutes') continue
    const work = it.sets.filter((s) => s.type === 'W' && s.minutes == null)
    if (work.length === 0) continue
    total++
    if (work.some((s) => s.rir != null)) withRir++
  }
  return { withRir, total }
}
