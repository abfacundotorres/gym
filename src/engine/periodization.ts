import { addDays, daysBetween, weekStart, type ISODate } from './dates'
import { HEAVY_SHARE, heavyShare } from './feedback'
import { REACTIVE_MIN_SIGNALS, reactiveSignals, type ReactiveSignal } from './reactive'
import { blockAdvice, type BlockAdvice } from './blockLength'
import { comparableKg } from './load'
import { exposuresOf } from './history'
import { promoteVariant } from './nextBlock'
import { phaseVolumeTarget } from './phase'
import { findPRs, type PR } from './prs'
import { trendOf, type Trend } from './stagnation'
import type { Exercise, Mesocycle, Muscle, Phase, PlanDay, PlanItem, Session, Settings } from './types'
import { volumeByMuscle } from './volume'
import { setsAtOneWeight } from './validity'

// ---------- Semanas ----------

export interface MesoWeek { week: number; total: number; isDeload: boolean; pausedWeeks?: number }

const weekIndex = (meso: Mesocycle, d: ISODate) => Math.floor(daysBetween(weekStart(meso.startDate), weekStart(d)) / 7) + 1
const pausedBefore = (paused: ISODate[], monday: ISODate) => paused.filter((p) => p < monday).length

/**
 * Semanas pasadas del mesociclo sin ninguna sesión terminada (D-50): no cuentan, el mesociclo se corre.
 * Solo mira semanas ya cerradas (la actual no) y deja de contar cuando el mesociclo ya habría terminado. Una semana de deload sin
 * sesiones **no** cuenta como pausa en ningún modo (D-85): es el descanso, o sea el deload hecho (antes solo valía con "semana sin pesas", D-78,
 * y en los otros modos el deload se corría una semana y volvía a tocar).
 */
export function pausedWeeks(meso: Mesocycle, sessions: Pick<Session, 'date' | 'status'>[], today: ISODate): ISODate[] {
  const withSession = new Set(sessions.filter((s) => s.status === 'finished').map((s) => weekStart(s.date)))
  const current = weekStart(today)
  const out: ISODate[] = []
  let active = 0
  let activeDeload = 0
  for (let w = weekStart(meso.startDate); w < current; w = addDays(w, 7)) {
    const inDeload = meso.deloadFrom ? w >= meso.deloadFrom : active >= meso.accumulationWeeks
    if (inDeload && activeDeload >= meso.deloadWeeks) break
    if (withSession.has(w)) {
      if (inDeload) activeDeload++
      else active++
    } else if (inDeload) activeDeload++ // deload sin sesiones: es el descanso, no una falta
    else out.push(w)
  }
  return out
}

/** Semana N de M del mesociclo (sin contar las pausadas); null si la fecha cae fuera. */
export function mesocycleWeek(meso: Mesocycle, date: ISODate, paused: ISODate[] = []): MesoWeek | null {
  if (daysBetween(weekStart(meso.startDate), weekStart(date)) < 0) return null
  const before = pausedBefore(paused, weekStart(date))
  const week = weekIndex(meso, date) - before
  const deloadWeek = meso.deloadFrom
    ? weekIndex(meso, meso.deloadFrom) - pausedBefore(paused, weekStart(meso.deloadFrom))
    : meso.accumulationWeeks + 1
  const total = deloadWeek - 1 + meso.deloadWeeks
  if (week > Math.max(total, deloadWeek - 1)) return null
  return { week, total, isDeload: week >= deloadWeek, ...(before > 0 ? { pausedWeeks: before } : {}) }
}

/** Lunes en que empieza el deload (corrido por las semanas pausadas). */
export function deloadStart(meso: Mesocycle, paused: ISODate[] = []): ISODate {
  if (meso.deloadFrom) return meso.deloadFrom
  let d = addDays(weekStart(meso.startDate), meso.accumulationWeeks * 7)
  for (const p of [...paused].sort()) if (p <= d) d = addDays(d, 7)
  return d
}

/** Lunes siguiente al final del mesociclo. */
export function mesocycleEnd(meso: Mesocycle, paused: ISODate[] = []): ISODate {
  const ds = deloadStart(meso, paused)
  let end = addDays(ds, meso.deloadWeeks * 7)
  for (const p of [...paused].sort()) if (p >= ds && p < end) end = addDays(end, 7)
  return end
}

// ---------- Deload (§8) ----------

/** Series en deload: la mitad, mínimo 2 (sin superar lo planificado). */
export function deloadSets(planned: number): number {
  return Math.min(planned, Math.max(2, Math.ceil(planned / 2)))
}

/** Carga de deload: −10 % (o `factor`) de la carga comparable, redondeado al incremento, en la unidad del ejercicio. */
export function deloadWeight(ex: Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment'>, weight: number | null, kgPerBrick: number, factor = 0.9): number | null {
  if (weight == null) return null
  const kg = comparableKg(ex, weight, kgPerBrick)
  if (kg == null) return weight
  const target = kg * factor
  let w: number
  if (ex.unit === 'per_side') w = (target - (ex.barKg ?? ex.sledKg ?? 0)) / 2
  else if (ex.unit === 'bricks') w = target / kgPerBrick
  else w = target
  const rounded = Math.round(w / ex.increment) * ex.increment
  // Si el redondeo no baja nada, bajar un incremento.
  return Math.max(0, rounded >= weight ? weight - ex.increment : rounded)
}

/** Lunes de la semana en curso como inicio de un deload adelantado. */
export function startDeloadNow(meso: Mesocycle, today: ISODate): Mesocycle {
  return { ...meso, deloadFrom: weekStart(today) }
}

/** Esta semana es normal (D-85): el deload pasa al lunes siguiente. Sirve para el deload adelantado y para el que tocaba por calendario. */
export function postponeDeload(meso: Mesocycle, today: ISODate): Mesocycle {
  return { ...meso, deloadFrom: addDays(weekStart(today), 7) }
}

/** ¿La semana de esa fecha es de deload, con las pausas del mesociclo? */
export function isDeloadWeek(meso: Mesocycle, sessions: Pick<Session, 'date' | 'status'>[], date: ISODate): boolean {
  return mesocycleWeek(meso, date, pausedWeeks(meso, sessions, date))?.isDeload ?? false
}

// ---------- Deload sugerido ----------

export type DeloadReason = 'stagnation' | 'readiness' | 'burned_out' | 'workload' | 'accumulated'
export interface DeloadSuggestion { reasons: DeloadReason[]; /** Señales de fatiga juntas dentro del bloque (D-111). */ signals: ReactiveSignal[]; stagnantShare: number; readinessAvg: number | null; stalled: string[]; heavyShare?: number }

/** Promedio de (sueño + energía) / 2 de las últimas `n` sesiones con readiness; null si hay menos. */
export function readinessAverage(sessions: Session[], n = 3): number | null {
  const withR = sessions.filter((s) => s.readiness).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, n)
  if (withR.length < n) return null
  return withR.reduce((a, s) => a + (s.readiness!.sleep + s.readiness!.energy) / 2, 0) / n
}

/**
 * (a) ≥40 % de los ejercicios del plan estancados o en baja (D-05);
 * (b) readiness promedio ≤ 2,5 en las últimas 3 sesiones; (c) "me siento quemado".
 * Solo cuenta ejercicios con tendencia evaluable (≥ suficientes datos).
 */
export function deloadSuggestion(
  planExerciseIds: string[],
  exercises: Map<string, Exercise>,
  sessions: Session[],
  kgPerBrick: number,
  burnedOut = false,
  phase?: Phase,
): DeloadSuggestion {
  const ids = [...new Set(planExerciseIds)].filter((id) => exercises.get(id) && !exercises.get(id)!.cardio)
  const trends: [string, Trend][] = ids.map((id) => [id, trendOf(exercises.get(id)!, exposuresOf(sessions, id), kgPerBrick, phase).trend])
  const stalled = trends.filter(([, t]) => t === 'stagnant' || t === 'regressing').map(([id]) => id)
  const stagnantShare = ids.length ? stalled.length / ids.length : 0
  const readinessAvg = readinessAverage(sessions)
  const reasons: DeloadReason[] = []
  if (ids.length && stagnantShare >= 0.4) reasons.push('stagnation')
  if (readinessAvg != null && readinessAvg <= 2.5) reasons.push('readiness')
  if (burnedOut) reasons.push('burned_out')
  // Lo que respondiste al terminar las sesiones (D-92): la carga viene pesada.
  const heavy = heavyShare(sessions)
  if (heavy != null && heavy >= HEAVY_SHARE) reasons.push('workload')
  // Fatiga que se va juntando (D-111): con 2 o más señales a la vez, se sugiere adelantar.
  const signals = reactiveSignals(sessions, planExerciseIds, exercises, kgPerBrick)
  if (signals.length >= REACTIVE_MIN_SIGNALS) reasons.push('accumulated')
  return { reasons, signals, stagnantShare, readinessAvg, stalled, ...(heavy != null ? { heavyShare: heavy } : {}) }
}

// ---------- Volumen semanal (§7) ----------

export type VolumeStatus = 'below' | 'in' | 'above'
export function volumeStatus(v: number, [lo, hi]: [number, number]): VolumeStatus {
  return v < lo ? 'below' : v > hi ? 'above' : 'in'
}

export function weekVolume(sessions: Session[], monday: ISODate, exercises: Map<string, Exercise>) {
  const items = sessions.filter((s) => weekStart(s.date) === monday).flatMap((s) => s.items)
  return volumeByMuscle(items, exercises)
}

// ---------- Revisión de fin de mesociclo ----------

export type Proposal =
  | { kind: 'rotate'; planDayId: string; exerciseId: string; to: string; reason: string; optional?: boolean }
  | { kind: 'sets'; planDayId: string; exerciseId: string; from: number; to: number; muscle: Muscle; reason: string }

export interface MesoReview {
  prs: (PR & { exerciseId: string; date: ISODate })[]
  volume: { muscle: Muscle; avg: number; target: [number, number]; status: VolumeStatus }[]
  stalled: string[]
  proposals: Proposal[]
  /** Qué variante se hizo en el bloque, por ejercicio del plan con alternativas (D-72). */
  variantsUsed: VariantUse[]
  /** Largo sugerido del próximo bloque (D-107). */
  block: BlockAdvice
}

export interface VariantUse { planDayId: string; exerciseId: string; used: { exerciseId: string; sessions: number }[] }

/**
 * Variantes que realmente se hicieron en el bloque, para cada ejercicio del plan que tiene alternativas: cuántas sesiones
 * con cada una (el ejercicio del plan y sus alternativas, en ese día). Sin sesiones no hay fila: no se inventa nada.
 */
export function variantsUsedIn(meso: Mesocycle, sessions: Session[], planDays: PlanDay[], paused: ISODate[] = []): VariantUse[] {
  const start = weekStart(meso.startDate)
  const end = mesocycleEnd(meso, paused)
  const inMeso = sessions.filter((s) => s.status === 'finished' && s.date >= start && s.date < end)
  const out: VariantUse[] = []
  for (const day of planDays) {
    for (const it of day.items) {
      if (!it.alt.length) continue
      const ids = new Set([it.exerciseId, ...it.alt])
      const counts = new Map<string, number>()
      for (const s of inMeso) {
        if (s.planDayId !== day.id) continue
        const seen = new Set(s.items.filter((i) => ids.has(i.exerciseId) && !i.skipped && i.sets.length > 0).map((i) => i.exerciseId))
        for (const id of seen) counts.set(id, (counts.get(id) ?? 0) + 1)
      }
      if (!counts.size) continue
      // La más usada primero; a igual cantidad, el orden del plan (la titular y después las alternativas).
      const order = [it.exerciseId, ...it.alt]
      const used = [...counts].map(([exerciseId, n]) => ({ exerciseId, sessions: n }))
        .sort((a, b) => b.sessions - a.sessions || order.indexOf(a.exerciseId) - order.indexOf(b.exerciseId))
      out.push({ planDayId: day.id, exerciseId: it.exerciseId, used })
    }
  }
  return out
}

/**
 * "Rotar todo lo que tenga variantes" con un toque: devuelve el conjunto de propuestas invertidas (`toggled`, mismo criterio que la
 * pantalla: las opcionales empiezan destildadas y el resto tildadas) con todas las rotaciones tildadas o destildadas. Las de series no se tocan.
 */
export function withAllRotations(proposals: Proposal[], toggled: Set<number>, on: boolean): Set<number> {
  const next = new Set(toggled)
  proposals.forEach((p, i) => {
    if (p.kind !== 'rotate') return
    const wantToggled = p.optional ? on : !on
    if (wantToggled) next.add(i)
    else next.delete(i)
  })
  return next
}

/** Máximo de series que la revisión propone sumar en un bloque (D-88). */
export const MAX_ADDED_SETS = 2

/** La revisión nunca propone pasar de acá: con 3 días y carga pesada, más series por ejercicio no se recuperan (D-89). */
export const MAX_PROPOSED_SETS = 3

export function reviewMesocycle(
  meso: Mesocycle,
  allSessions: Session[],
  exercises: Map<string, Exercise>,
  planDays: PlanDay[],
  settings: Pick<Settings, 'kgPerBrick' | 'volumeTarget'>,
  paused: ISODate[] = [],
  /** Plan sobre el que se proponen los cambios del siguiente bloque (D-73): la plantilla, si se preparó. Por defecto, el de hoy. */
  nextPlan: PlanDay[] = planDays,
): MesoReview {
  const K = settings.kgPerBrick
  const start = weekStart(meso.startDate)
  const dStart = deloadStart(meso, paused)
  const inMeso = allSessions.filter((s) => s.status === 'finished' && s.date >= start && s.date < mesocycleEnd(meso, paused))
  const accum = inMeso.filter((s) => s.date < dStart && !s.deload)

  // PRs dentro del mesociclo (contra todo lo anterior)
  const prs: MesoReview['prs'] = []
  const exIds = [...new Set(inMeso.flatMap((s) => s.exerciseIds))]
  for (const id of exIds) {
    const ex = exercises.get(id)
    if (!ex) continue
    const all = exposuresOf(allSessions.filter((s) => s.status === 'finished'), id)
    all.forEach((e, i) => {
      if (e.date < start || e.date >= mesocycleEnd(meso, paused)) return
      for (const pr of findPRs(ex, e, all.slice(0, i), K)) prs.push({ ...pr, exerciseId: id, date: e.date })
    })
  }

  // Volumen semanal promedio en acumulación (semanas con al menos una sesión)
  const weeks = [...new Set(accum.map((s) => weekStart(s.date)))]
  const totals = new Map<Muscle, number>()
  for (const w of weeks) {
    const v = weekVolume(accum, w, exercises)
    for (const [m, x] of Object.entries(v) as [Muscle, { total: number }][]) totals.set(m, (totals.get(m) ?? 0) + x.total)
  }
  const muscles = Object.keys(settings.volumeTarget) as Muscle[]
  const volume = muscles.map((m) => {
    const avg = weeks.length ? (totals.get(m) ?? 0) / weeks.length : 0
    const target = phaseVolumeTarget(settings.volumeTarget[m], meso.phase)
    return { muscle: m, avg: Math.round(avg * 10) / 10, target, status: volumeStatus(avg, target) }
  })

  // Estancados al cierre
  const planIds = [...new Set(planDays.flatMap((d) => d.items.map((i) => i.exerciseId)))]
  const stalled = planIds.filter((id) => {
    const ex = exercises.get(id)
    if (!ex || ex.cardio) return false
    const t = trendOf(ex, exposuresOf(allSessions.filter((s) => s.status === 'finished' && s.date < mesocycleEnd(meso, paused)), id), K, meso.phase).trend
    return t === 'stagnant' || t === 'regressing'
  })

  // Propuestas
  const proposals: Proposal[] = []
  for (const day of nextPlan) {
    for (const it of day.items) {
      if (!stalled.includes(it.exerciseId) || !it.alt.length) continue
      const ex = exercises.get(it.exerciseId)!
      const to = it.alt.find((a) => exercises.get(a)?.family === ex.family && !exercises.get(a)?.archived)
      if (to) proposals.push({ kind: 'rotate', planDayId: day.id, exerciseId: it.exerciseId, to, reason: 'estancado: rotar variante' })
    }
  }
  // Molestias o dolor en 2 de las últimas 3 veces (D-52): rotar variante, tildado por defecto.
  const finishedSessions = allSessions.filter((s) => s.status === 'finished')
  const alreadyRotating = (dayId: string, exId: string) => proposals.some((p) => p.kind === 'rotate' && p.planDayId === dayId && p.exerciseId === exId)
  for (const day of nextPlan) {
    for (const it of day.items) {
      if (it.optional || alreadyRotating(day.id, it.exerciseId)) continue
      const recent = exposuresOf(finishedSessions, it.exerciseId).slice(-3)
      if (recent.filter((e) => e.item.pain).length < 2) continue
      const ex = exercises.get(it.exerciseId)
      const to = ex && it.alt.find((a) => exercises.get(a)?.family === ex.family && !exercises.get(a)?.archived)
      if (to) proposals.push({ kind: 'rotate', planDayId: day.id, exerciseId: it.exerciseId, to, reason: 'molestias repetidas: rotar variante' })
    }
  }
  // Rotación opcional (§6.5): el resto de los ejercicios con alternativa de la misma familia. Destildada por defecto.
  for (const day of nextPlan) {
    for (const it of day.items) {
      if (stalled.includes(it.exerciseId) || it.optional || alreadyRotating(day.id, it.exerciseId)) continue
      const ex = exercises.get(it.exerciseId)
      const to = ex && it.alt.find((a) => exercises.get(a)?.family === ex.family && !exercises.get(a)?.archived)
      if (to) proposals.push({ kind: 'rotate', planDayId: day.id, exerciseId: it.exerciseId, to, reason: 'rotación opcional de variante', optional: true })
    }
  }
  if (weeks.length) {
    // Sumar series (D-88): solo donde hay base para pedir más y sin acumular. Cada músculo por debajo del objetivo es un candidato; se
    // ordenan por cuánto les falta y se suman a lo sumo MAX_ADDED_SETS series en todo el bloque (más es volumen que no se recupera).
    const fatigued = (readinessAverage(inMeso) ?? 5) <= 2.5
    const stalledSet = new Set(stalled)
    const finishedAll = allSessions.filter((s) => s.status === 'finished' && s.date < mesocycleEnd(meso, paused))
    const grows = (it: PlanItem): boolean => {
      const ex = exercises.get(it.exerciseId)
      if (!ex || it.optional || ex.cardio || stalledSet.has(it.exerciseId) || it.sets >= MAX_PROPOSED_SETS) return false
      // Las dos últimas veces tienen que haber completado las series que tenía el plan durante el bloque (no las de la plantilla).
      const had = planDays.flatMap((d) => d.items).find((i) => i.exerciseId === it.exerciseId)?.sets ?? it.sets
      const last2 = exposuresOf(finishedAll, it.exerciseId).slice(-2)
      return last2.length === 2 && last2.every((e) => setsAtOneWeight(e.item) >= had)
    }
    const additions: Proposal[] = []
    const added = new Set<string>()
    for (const v of [...volume].filter((x) => x.status === 'below').sort((a, b) => (b.target[0] - b.avg) - (a.target[0] - a.avg))) {
      if (fatigued || additions.length >= MAX_ADDED_SETS) break
      const cands = nextPlan.flatMap((d) => d.items.filter((i) => exercises.get(i.exerciseId)?.primary.includes(v.muscle) && grows(i) && !added.has(i.exerciseId)).map((i) => ({ d, i })))
      if (!cands.length) continue
      const c = cands.reduce((a, b) => (b.i.sets < a.i.sets ? b : a))
      added.add(c.i.exerciseId)
      additions.push({ kind: 'sets', planDayId: c.d.id, exerciseId: c.i.exerciseId, from: c.i.sets, to: c.i.sets + 1, muscle: v.muscle, reason: `${v.avg} series/semana, por debajo de ${v.target[0]}; viene completando las series` })
    }
    proposals.push(...additions)
    // Sacar series sigue como antes: el que más tiene, entre los músculos por encima del objetivo.
    for (const v of volume) {
      if (v.status !== 'above') continue
      const cands = nextPlan.flatMap((d) => d.items.filter((i) => !i.optional && exercises.get(i.exerciseId)?.primary.includes(v.muscle)).map((i) => ({ d, i })))
      if (!cands.length) continue
      const c = cands.reduce((a, b) => (b.i.sets > a.i.sets ? b : a))
      if (c.i.sets > 2) proposals.push({ kind: 'sets', planDayId: c.d.id, exerciseId: c.i.exerciseId, from: c.i.sets, to: c.i.sets - 1, muscle: v.muscle, reason: `${v.avg} series/semana, por encima de ${v.target[1]}` })
    }
  }
  const evaluable = planIds.filter((id) => { const ex = exercises.get(id); return ex && !ex.cardio })
  const block = blockAdvice({
    current: meso.accumulationWeeks,
    deloadEarly: !!meso.deloadFrom,
    sessions: accum,
    weeksDone: weeks.length,
    stalledShare: evaluable.length ? stalled.length / evaluable.length : 0,
    readinessAvg: readinessAverage(accum),
    prs: prs.length,
  })
  return { prs, volume, stalled, proposals, variantsUsed: variantsUsedIn(meso, allSessions, planDays, paused), block }
}

/** Aplica propuestas aceptadas al plan (puro). En una rotación, la variante vieja pasa a alternativa. */
export function applyProposals(planDays: PlanDay[], accepted: Proposal[]): PlanDay[] {
  return planDays.map((d) => ({
    ...d,
    items: d.items.map((it) => {
      let out = it
      for (const p of accepted) {
        if (p.planDayId !== d.id || p.exerciseId !== it.exerciseId) continue
        if (p.kind === 'sets') out = { ...out, sets: p.to }
        else out = promoteVariant(out, p.to)
      }
      return out
    }),
  }))
}

/** Inicio del próximo mesociclo: el lunes siguiente al final, o el lunes de esta semana si ya pasó. */
export function nextMesocycleStart(meso: Mesocycle, today: ISODate, paused: ISODate[] = []): ISODate {
  const end = mesocycleEnd(meso, paused)
  return today < end ? end : weekStart(today)
}
