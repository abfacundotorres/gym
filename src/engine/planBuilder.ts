import { dayFatigue, FATIGUE_BUDGET, setCost } from './fatigue'
import { plannedByDay } from './distribution'
import { isCompound } from './risk'
import { MUSCLES, type Exercise, type Muscle, type PlanDay, type PlanItem } from './types'

/**
 * Armado de plan guiado (D-118). Criterios míos, sin validar. Con los días que elegís arma un reparto clásico:
 * 1 a 3 días cuerpo completo, 4 torso/pierna dos veces, 5 empuje/tirón/pierna + torso/pierna, 6 empuje/tirón/pierna dos veces.
 * Cada día tiene "huecos" (músculo + compuesto o aislado). Cada hueco toma el ejercicio que más usaste de tu catálogo; si el mismo hueco
 * aparece en más de un día se usa otra variante. Series por hueco: el punto medio de tu objetivo semanal del músculo (el techo si lo
 * priorizás, 2 a 5 por ejercicio), recortadas si el músculo (con secundarios al 50 %, como Volumen) pasa de su techo. Cada día se ordena de
 * lo que más cansa a lo que menos (D-116) y se recorta hasta entrar en el presupuesto de fatiga.
 */
export const MAX_DAYS = 6
export const MIN_SETS = 2
export const MAX_SETS = 5
export const MAX_PRIORITY = 3

type Kind = 'c' | 'i'
export type Slot = [Muscle, Kind]

export const UPPER: Slot[] = [['chest', 'c'], ['lats', 'c'], ['upper_back', 'c'], ['delt_side', 'i'], ['triceps', 'i'], ['biceps', 'i']]
export const LOWER: Slot[] = [['quads', 'c'], ['hamstrings', 'c'], ['hamstrings', 'i'], ['quads', 'i'], ['calves', 'i']]
export const PUSH: Slot[] = [['chest', 'c'], ['delt_front', 'c'], ['chest', 'i'], ['delt_side', 'i'], ['triceps', 'i']]
export const PULL: Slot[] = [['lats', 'c'], ['upper_back', 'c'], ['biceps', 'i'], ['biceps', 'i']]
export const FULL_A: Slot[] = [['chest', 'c'], ['lats', 'c'], ['quads', 'c'], ['hamstrings', 'c'], ['delt_side', 'i'], ['biceps', 'i']]
export const FULL_B: Slot[] = [['delt_front', 'c'], ['upper_back', 'c'], ['quads', 'c'], ['hamstrings', 'i'], ['triceps', 'i'], ['calves', 'i']]

export interface Template { name: string; slots: Slot[] }
export function templatesFor(n: number): Template[] {
  if (n <= 1) return [{ name: 'Cuerpo completo', slots: FULL_A }]
  if (n === 2) return [{ name: 'Cuerpo completo A', slots: FULL_A }, { name: 'Cuerpo completo B', slots: FULL_B }]
  if (n === 3) return [{ name: 'Cuerpo completo A', slots: FULL_A }, { name: 'Cuerpo completo B', slots: FULL_B }, { name: 'Cuerpo completo C', slots: FULL_A }]
  if (n === 4) return [{ name: 'Torso A', slots: UPPER }, { name: 'Pierna A', slots: LOWER }, { name: 'Torso B', slots: UPPER }, { name: 'Pierna B', slots: LOWER }]
  if (n === 5) return [{ name: 'Empuje', slots: PUSH }, { name: 'Tirón', slots: PULL }, { name: 'Pierna A', slots: LOWER }, { name: 'Torso', slots: UPPER }, { name: 'Pierna B', slots: LOWER }]
  return [{ name: 'Empuje A', slots: PUSH }, { name: 'Tirón A', slots: PULL }, { name: 'Pierna A', slots: LOWER }, { name: 'Empuje B', slots: PUSH }, { name: 'Tirón B', slots: PULL }, { name: 'Pierna B', slots: LOWER }]
}

export interface BuildInput {
  /** 0 = domingo … 6 = sábado; entre 1 y MAX_DAYS. */
  weekdays: number[]
  priority: Muscle[]
  exercises: Exercise[]
  /** Cuántas veces usaste cada ejercicio (más usado = primero). */
  usage: Map<string, number>
  volumeTarget: Record<Muscle, [number, number]>
  /** Días del reparto, uno por día elegido (D-138). Sin esto, el clásico según la cantidad de días. */
  templates?: Template[]
  /** Tope de series por ejercicio (por defecto, MAX_SETS). */
  maxSets?: number
  /** Repetir el mismo ejercicio cuando un hueco vuelve otro día, en vez de rotar variantes. */
  pinned?: boolean
}

export type BuiltDay = Omit<PlanDay, 'id'>

function candidates(exs: Exercise[], muscle: Muscle, kind: Kind, usage: Map<string, number>): Exercise[] {
  const base = exs.filter((e) => !e.archived && !e.cardio && e.unit !== 'minutes' && e.primary.includes(muscle))
  const kinded = base.filter((e) => (kind === 'c') === isCompound(e))
  // Sin aislado o sin compuesto para ese músculo, se usa lo que haya antes que dejar el hueco vacío.
  const pool = kinded.length ? kinded : base
  return [...pool].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.id.localeCompare(b.id))
}

export function buildPlan(input: BuildInput): BuiltDay[] {
  const weekdays = [...new Set(input.weekdays)].sort((a, b) => a - b).slice(0, input.templates?.length ?? MAX_DAYS)
  if (!weekdays.length) return []
  const tpls = input.templates?.slice(0, weekdays.length) ?? templatesFor(weekdays.length)
  const cap = Math.max(MIN_SETS, Math.min(MAX_SETS, input.maxSets ?? MAX_SETS))
  const count = new Map<string, number>()
  for (const t of tpls) for (const [m, k] of t.slots) count.set(`${m}:${k}`, (count.get(`${m}:${k}`) ?? 0) + 1)
  const musclesSlots = new Map<Muscle, number>()
  for (const t of tpls) for (const [m] of t.slots) musclesSlots.set(m, (musclesSlots.get(m) ?? 0) + 1)
  const weekly = (m: Muscle) => {
    const [lo, hi] = input.volumeTarget[m]
    return input.priority.includes(m) ? hi : Math.round((lo + hi) / 2)
  }
  const used = new Map<string, number>() // veces que ya salió un hueco igual, para rotar variantes

  const days: BuiltDay[] = tpls.map((t, di) => {
    if (input.pinned) used.clear()
    const taken = new Set<string>()
    const items: PlanItem[] = []
    for (const [m, k] of t.slots) {
      const key = `${m}:${k}`
      const cands = candidates(input.exercises, m, k, input.usage)
      if (!cands.length) continue
      const turn = used.get(key) ?? 0
      used.set(key, turn + 1)
      const rotated = [...cands.slice(turn % cands.length), ...cands.slice(0, turn % cands.length)]
      const pick = rotated.find((e) => !taken.has(e.id)) ?? null
      if (!pick) continue
      taken.add(pick.id)
      const sets = Math.min(cap, Math.max(MIN_SETS, Math.round(weekly(m) / (musclesSlots.get(m) ?? 1))))
      items.push({ exerciseId: pick.id, sets, alt: rotated.filter((e) => e.id !== pick.id && e.family === pick.family).slice(0, 2).map((e) => e.id) })
    }
    return { name: t.name, weekday: weekdays[di]!, items }
  })

  const byId = new Map(input.exercises.map((e) => [e.id, e]))
  // Orden por lo que más cansa; a igual costo, los músculos priorizados primero.
  for (const d of days) {
    const rank = (i: PlanItem) => {
      const ex = byId.get(i.exerciseId)!
      return setCost(ex) * 10 + (ex.primary.some((m) => input.priority.includes(m)) ? 1 : 0)
    }
    d.items = d.items.map((it, idx) => ({ it, idx })).sort((a, b) => rank(b.it) - rank(a.it) || a.idx - b.idx).map((x) => x.it)
  }

  // Techo de volumen por músculo con secundarios al 50 %: se recorta de a una serie el ejercicio con más series de ese músculo.
  const asDays = (): PlanDay[] => days.map((d, i) => ({ ...d, id: `b${i}` }))
  for (const m of MUSCLES) {
    const hi = input.volumeTarget[m][1]
    for (let guard = 0; guard < 40; guard++) {
      const eff = [...plannedByDay(asDays(), byId).values()].reduce((a, x) => a + (x[m] ?? 0), 0)
      if (eff <= hi) break
      const pool = days.flatMap((d) => d.items).filter((i) => i.sets > MIN_SETS && byId.get(i.exerciseId)!.primary.includes(m))
      const top = pool.sort((a, b) => b.sets - a.sets)[0]
      if (!top) break
      top.sets -= 1
    }
  }

  // Presupuesto de fatiga: baja de a una serie lo que más cansa y viene último hasta entrar; el aislado que queda en el mínimo se saca.
  for (const d of days) {
    for (let guard = 0; guard < 80; guard++) {
      const f = dayFatigue({ ...d, id: 'x' }, byId)
      if (f.total <= FATIGUE_BUDGET) break
      const trimmable = [...d.items].reverse().find((i) => i.sets > MIN_SETS)
      if (trimmable) { trimmable.sets -= 1; continue }
      if (d.items.length <= 2) break
      d.items.pop()
    }
  }
  return days
}
