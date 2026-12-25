import { CATALOG } from './catalog'
import { buildPlan, type BuildInput, type BuiltDay } from './planBuilder'
import { defaultSettings, MUSCLES, type Exercise, type Muscle, type PlanDay } from './types'

/**
 * Alta de quien instala la app sin datos (D-132). Con pocas respuestas (equipo, experiencia, días, prioridades) elige ejercicios de partida
 * del catálogo y arma un plan con el mismo asistente de D-118. Criterios míos, sin validar.
 */
export const GEARS = ['gym', 'barbell', 'dumbbells'] as const
export type Gear = (typeof GEARS)[number]
export type Level = 'new' | 'trained'

/** Qué hace falta para cada ejercicio; lo que no figura necesita máquina o polea. */
const NEEDS: Record<string, 'barbell' | 'dumbbells'> = {
  bench_flat_barbell: 'barbell', ohp_barbell: 'barbell', row_barbell: 'barbell', squat_barbell: 'barbell', rdl_barbell: 'barbell', hip_thrust_barbell: 'barbell',
  bench_flat_db: 'dumbbells', incline_db_press: 'dumbbells', fly_db: 'dumbbells', ohp_db: 'dumbbells', row_db_incline: 'dumbbells', row_db_one_arm: 'dumbbells',
  lateral_raise_db: 'dumbbells', rear_delt_db: 'dumbbells', triceps_db_lying: 'dumbbells', triceps_db_overhead: 'dumbbells', curl_incline_db: 'dumbbells',
  curl_hammer_db: 'dumbbells', squat_goblet: 'dumbbells', split_squat_db: 'dumbbells', walking_lunge_db: 'dumbbells', rdl_dumbbell: 'dumbbells', calf_raise_db: 'dumbbells',
}
const needs = (id: string) => NEEDS[id] ?? 'machine'

/** Equipo que se deduce de tus ejercicios: con alguno de máquina o propio, gimnasio. */
export function gearOf(exercises: Pick<Exercise, 'id'>[]): Gear {
  if (!exercises.length || exercises.some((e) => needs(e.id) === 'machine')) return 'gym'
  return exercises.some((e) => needs(e.id) === 'barbell') ? 'barbell' : 'dumbbells'
}

/** Series por músculo y semana para quien recién empieza: menos que el objetivo por defecto (6 a 12). */
export const NEW_TARGET: [number, number] = [4, 8]

/**
 * Ejercicios de partida según el equipo. "Barra" incluye mancuernas. Las máquinas que en el catálogo van en ladrillos entran en kg:
 * cuánto pesa un ladrillo depende de cada gimnasio y a alguien nuevo no se le puede suponer.
 */
export function starterExercises(gear: Gear): Exercise[] {
  return CATALOG
    .filter((c) => gear === 'gym' || needs(c.id) === 'dumbbells' || (gear === 'barbell' && needs(c.id) === 'barbell'))
    .map((c) => ({ ...structuredClone(c), ...(c.unit === 'bricks' ? { unit: 'total' as const, increment: 5 } : {}) }))
}

export function starterVolume(level: Level): Record<Muscle, [number, number]> {
  const target = defaultSettings().volumeTarget
  if (level === 'new') for (const m of MUSCLES) target[m] = [...NEW_TARGET]
  return target
}

/**
 * Sin historial no hay "el que más usaste": el asistente recibe este orden de preferencia. Quien recién empieza arranca por máquinas y
 * mancuernas (más fáciles de aprender y de dejar a mitad de la serie); con barra, por los básicos.
 */
export function starterPreference(exercises: Exercise[], level: Level): Map<string, number> {
  const base = { machine: 2, dumbbells: 1, barbell: 0 }
  const order = new Map(CATALOG.map((c, i) => [c.id, i]))
  return new Map(exercises.map((e) => [e.id, (level === 'new' ? base[needs(e.id)] * 1000 : 0) + CATALOG.length - (order.get(e.id) ?? 0)]))
}

/** Tope de series por ejercicio en el plan de partida: con un solo hueco por músculo el asistente llega a 5 seguidas, mucho para empezar. */
export const STARTER_MAX_SETS: Record<Level, number> = { new: 3, trained: 4 }

export interface StarterInput { gear: Gear; level: Level; weekdays: number[]; priority: Muscle[]; /** Reparto elegido (D-138); sin esto, el clásico. */ build?: (i: BuildInput) => BuiltDay[] }

const withId = (d: BuiltDay): PlanDay => ({ ...d, id: `plan-${d.weekday}` })

export function starterPlan(i: StarterInput): PlanDay[] {
  const exercises = starterExercises(i.gear)
  return (i.build ?? buildPlan)({ weekdays: i.weekdays, priority: i.priority, exercises, usage: starterPreference(exercises, i.level), volumeTarget: starterVolume(i.level) })
    .map((d) => withId({ ...d, items: d.items.map((it) => ({ ...it, sets: Math.min(it.sets, STARTER_MAX_SETS[i.level]) })) }))
}

/** Para armarlo a mano: un día vacío por cada día elegido. */
export function blankPlan(weekdays: number[]): PlanDay[] {
  return [...new Set(weekdays)].sort((a, b) => a - b).map((weekday, i) => withId({ name: `Día ${i + 1}`, weekday, items: [] }))
}

/** Reemplazos para un ejercicio del día: mismo músculo principal, que no esté ya en el día. Primero los de su familia. */
export function swapOptions(day: Pick<PlanDay, 'items'>, exerciseId: string, exercises: Exercise[]): Exercise[] {
  const ex = exercises.find((e) => e.id === exerciseId)
  if (!ex) return []
  const taken = new Set(day.items.map((i) => i.exerciseId))
  return exercises
    .filter((e) => !taken.has(e.id) && !e.archived && e.primary.some((m) => ex.primary.includes(m)))
    .sort((a, b) => Number(b.family === ex.family) - Number(a.family === ex.family) || a.name.localeCompare(b.name))
}

/** Cambia un ejercicio por otro en el mismo lugar y con las mismas series; el que sale queda como alternativa si es de la misma familia. */
export function swapInDay(day: PlanDay, from: string, to: string, exercises: Exercise[]): PlanDay {
  const fam = (id: string) => exercises.find((e) => e.id === id)?.family
  return {
    ...day,
    items: day.items.map((i) => i.exerciseId !== from ? i : { ...i, exerciseId: to, alt: [...new Set([from, ...i.alt])].filter((a) => a !== to && fam(a) === fam(to)) }),
  }
}
