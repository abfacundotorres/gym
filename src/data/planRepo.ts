import { weekStart, type ISODate } from '../engine/dates'
import { postponeDeload, startDeloadNow } from '../engine/periodization'
import { addPlanItem, moveItem, removePlanItem } from '../engine/planEdit'
import type { Exercise, Mesocycle, Phase, PlanDay } from '../engine/types'
import { exportBackup } from './backup'
import type { GymDB } from './db'
import { snapshotBeforeChange } from './safety'

export const META_DELOAD_DISMISSED = 'deloadDismissedWeek'
export const META_RESTART_DISMISSED = 'restartDismissedWeek'

export async function activeMesocycle(db: GymDB): Promise<Mesocycle | undefined> {
  return db.mesocycles.where('status').equals('active').first()
}

export async function saveMesocycle(db: GymDB, meso: Mesocycle): Promise<void> {
  await db.mesocycles.put(meso)
}

export async function deloadThisWeek(db: GymDB, meso: Mesocycle, today: ISODate): Promise<void> {
  await db.mesocycles.put(startDeloadNow(meso, today))
}

/** "Esta semana es normal" (D-85): el deload pasa al lunes siguiente. */
export async function postponeDeloadThisWeek(db: GymDB, meso: Mesocycle, today: ISODate): Promise<void> {
  await db.mesocycles.put(postponeDeload(meso, today))
}

/** Cierra el mesociclo actual, aplica el plan nuevo y abre el siguiente. */
export async function startNextMesocycle(db: GymDB, prev: Mesocycle, start: ISODate, plan: PlanDay[] | null, notes = '', phase: Phase | null = prev.phase ?? null, accumulationWeeks = prev.accumulationWeeks): Promise<Mesocycle> {
  const next: Mesocycle = {
    id: `meso-${start}`,
    startDate: start,
    accumulationWeeks,
    deloadWeeks: prev.deloadWeeks,
    status: 'active',
    notes,
    ...(phase ? { phase } : {}),
  }
  await db.transaction('rw', db.mesocycles, db.planDays, async () => {
    // La plantilla del bloque que se cierra ya se aplicó (o se descartó): no queda en el historial.
    const { nextPlan: _applied, ...closed } = prev
    await db.mesocycles.put({ ...closed, status: 'finished' })
    await db.mesocycles.put(next)
    if (plan) await db.planDays.bulkPut(plan)
  })
  return next
}

/** Guarda (o, con null, descarta) la plantilla del bloque siguiente en el mesociclo activo (D-73). */
export async function saveNextPlan(db: GymDB, mesoId: string, plan: PlanDay[] | null): Promise<void> {
  await db.transaction('rw', db.mesocycles, async () => {
    const m = await db.mesocycles.get(mesoId)
    if (!m || m.status !== 'active') return
    const { nextPlan: _old, ...rest } = m
    await db.mesocycles.put(plan ? { ...rest, nextPlan: plan } : rest)
  })
}

/** "Seguir donde estaba": no se vuelve a ofrecer el reinicio esta semana (D-99). */
export async function dismissRestartOffer(db: GymDB, today: ISODate): Promise<void> {
  await db.meta.put({ key: META_RESTART_DISMISSED, value: weekStart(today) })
}

/**
 * Reinicio del bloque tras una pausa larga (D-99): cierra el bloque y abre uno nuevo desde el lunes de esta semana, con el mismo largo
 * y fase. La plantilla del bloque siguiente, si había una preparada, pasa al nuevo (no se pierde). El plan de ejercicios no cambia.
 */
export async function restartMesocycle(db: GymDB, prev: Mesocycle, today: ISODate, days: number): Promise<Mesocycle> {
  const next = await startNextMesocycle(db, prev, weekStart(today), null, `Reinicio tras ${days} días sin entrenar`)
  if (prev.nextPlan) await saveNextPlan(db, next.id, prev.nextPlan)
  return next
}

export async function createFirstMesocycle(db: GymDB, today: ISODate): Promise<Mesocycle> {
  const m: Mesocycle = { id: `meso-${weekStart(today)}`, startDate: weekStart(today), accumulationWeeks: 5, deloadWeeks: 1, status: 'active', notes: '' }
  await db.mesocycles.put(m)
  return m
}

export async function setPlanItemSets(db: GymDB, planDayId: string, exerciseId: string, sets: number): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    const d = await db.planDays.get(planDayId)
    if (!d) return
    await db.planDays.put({ ...d, items: d.items.map((i) => (i.exerciseId === exerciseId ? { ...i, sets } : i)) })
  })
}

/** Marca o desmarca un ejercicio del plan como opcional (D-112): va al final de la sesión y se omite en la sesión corta. */
export async function setPlanItemOptional(db: GymDB, planDayId: string, exerciseId: string, optional: boolean): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    const d = await db.planDays.get(planDayId)
    if (!d) return
    await db.planDays.put({
      ...d,
      items: d.items.map((i) => {
        if (i.exerciseId !== exerciseId) return i
        const { optional: _o, ...rest } = i
        return optional ? { ...rest, optional: true } : rest
      }),
    })
  })
}

/**
 * Agrega o quita una opción (variante) a un ejercicio del plan, en todos los días donde aparece: es el mismo ejercicio,
 * y las opciones son las que se ofrecen para elegir en cada sesión (D-67).
 */
export async function setPlanAlt(db: GymDB, exerciseId: string, altId: string, on: boolean): Promise<void> {
  if (altId === exerciseId) return
  await db.transaction('rw', db.planDays, async () => {
    for (const d of await db.planDays.toArray()) {
      if (!d.items.some((i) => i.exerciseId === exerciseId)) continue
      const items = d.items.map((i) => {
        if (i.exerciseId !== exerciseId) return i
        const alt = on ? (i.alt.includes(altId) ? i.alt : [...i.alt, altId]) : i.alt.filter((a) => a !== altId)
        return { ...i, alt }
      })
      await db.planDays.put({ ...d, items })
    }
  })
}

export async function toggleSkipped(db: GymDB, date: ISODate, planDayId: string): Promise<void> {
  const id = `skip-${date}`
  if (await db.dayMarks.get(id)) await db.dayMarks.delete(id)
  else await db.dayMarks.put({ id, date, kind: 'skipped', planDayId })
}

export async function dismissDeloadSuggestion(db: GymDB, today: ISODate): Promise<void> {
  await db.meta.put({ key: META_DELOAD_DISMISSED, value: weekStart(today) })
}


/**
 * Cambia (o, con null, quita) el rango de reps del plan para un ejercicio, en todos los días donde aparece (D-81). Sin rango del plan
 * rige el del ejercicio. Es la misma idea que las variantes: es el mismo ejercicio en todos los días.
 */
export async function setRangeOverride(db: GymDB, exerciseId: string, range: [number, number] | null): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    for (const d of await db.planDays.toArray()) {
      if (!d.items.some((i) => i.exerciseId === exerciseId)) continue
      const items = d.items.map((i) => {
        if (i.exerciseId !== exerciseId) return i
        const { rangeOverride: _old, ...rest } = i
        return range ? { ...rest, rangeOverride: range } : rest
      })
      await db.planDays.put({ ...d, items })
    }
  })
}

/** Cambios al plan de hoy (D-83): sumar, sacar y reordenar ejercicios de un día. Usan las funciones puras de `engine/planEdit`. */
async function editDay(db: GymDB, dayId: string, f: (days: PlanDay[]) => PlanDay[]): Promise<void> {
  await db.transaction('rw', db.planDays, async () => {
    const before = await db.planDays.toArray()
    const after = f(before)
    const next = after.find((d) => d.id === dayId)
    if (next && JSON.stringify(next) !== JSON.stringify(before.find((d) => d.id === dayId))) await db.planDays.put(next)
  })
}

export const addExerciseToDay = (db: GymDB, dayId: string, exerciseId: string) => editDay(db, dayId, (days) => addPlanItem(days, dayId, exerciseId))
export const removeExerciseFromDay = (db: GymDB, dayId: string, exerciseId: string) => editDay(db, dayId, (days) => removePlanItem(days, dayId, exerciseId))
/** Cambia solo la fase de un mesociclo (D-140). */
export async function setMesocyclePhase(db: GymDB, id: string, phase: Phase): Promise<void> {
  await db.mesocycles.update(id, { phase })
}

export const moveExerciseInDay = (db: GymDB, dayId: string, exerciseId: string, dir: -1 | 1) =>
  editDay(db, dayId, (days) => days.map((d) => (d.id === dayId ? { ...d, items: moveItem(d.items, exerciseId, dir) } : d)))

/** Crea los ejercicios de esos días que faltan en el almacén, sin pisar los que ya están. */
async function addMissing(db: GymDB, days: Pick<PlanDay, 'items'>[], pool: Exercise[]): Promise<void> {
  const ids = new Set(days.flatMap((d) => d.items).flatMap((i) => [i.exerciseId, ...i.alt]))
  const have = new Set(await db.exercises.toCollection().primaryKeys())
  await db.exercises.bulkAdd(pool.filter((e) => ids.has(e.id) && !have.has(e.id)))
}

/** Olvida los ajustes hechos por una molestia (D-77) sobre días que ya no son los de antes: deshacerlos tocaría otro plan (D-140). La molestia queda. */
async function forgetZoneChanges(db: GymDB, gone: (dayId: string) => boolean): Promise<void> {
  for (const i of await db.zoneIssues.toArray()) {
    if (!i.planChanges?.some((c) => gone(c.planDayId))) continue
    const { planChanges, ...rest } = i
    const left = planChanges.filter((c) => !gone(c.planDayId))
    await db.zoneIssues.put(left.length ? { ...rest, planChanges: left } : rest)
  }
}

const training = async (db: GymDB) => (await db.sessions.where('status').equals('in_progress').count()) > 0

/** Suma un día al plan (D-137). false si está vacío, si ese día de la semana ya tiene uno o si hay una sesión en curso. */
export async function addPlanDay(db: GymDB, day: Omit<PlanDay, 'id'>, pool: Exercise[] = []): Promise<boolean> {
  return db.transaction('rw', [db.planDays, db.sessions, db.exercises], async () => {
    const id = `plan-${day.weekday}`
    if (!day.items.length || (await training(db))) return false
    if ((await db.planDays.toArray()).some((d) => d.weekday === day.weekday || d.id === id)) return false
    await addMissing(db, [day], pool)
    await db.planDays.add({ ...day, name: day.name.trim() || 'Día nuevo', id })
    return true
  })
}

export async function renamePlanDay(db: GymDB, dayId: string, name: string): Promise<void> {
  if (name.trim()) await db.planDays.update(dayId, { name: name.trim() })
}

/** Quita un día entero del plan (D-137), también de la plantilla del bloque siguiente. El historial queda. El último día no se puede quitar. */
export async function removePlanDay(db: GymDB, dayId: string): Promise<boolean> {
  if ((await training(db)) || (await db.planDays.count()) <= 1) return false
  await snapshotBeforeChange(await exportBackup(db), 'quitar un día del plan')
  return db.transaction('rw', [db.planDays, db.sessions, db.mesocycles, db.zoneIssues], async () => {
    if ((await training(db)) || (await db.planDays.count()) <= 1) return false
    await db.planDays.delete(dayId)
    await forgetZoneChanges(db, (id) => id === dayId)
    for (const m of await db.mesocycles.where('status').equals('active').toArray()) {
      if (!m.nextPlan?.some((d) => d.id === dayId)) continue
      const { nextPlan, ...rest } = m
      const left = nextPlan.filter((d) => d.id !== dayId)
      await db.mesocycles.put(left.length ? { ...rest, nextPlan: left } : rest)
    }
    return true
  })
}

/**
 * Reemplaza el plan por uno armado con el asistente (D-118). Cada día conserva el id del día que ya había en ese día de la semana
 * (así el historial sigue apuntando a un día del plan); los demás toman `plan-<día>`. Se descarta la plantilla del bloque siguiente
 * (no cuadraría con los días nuevos). El historial no se toca. De `pool` se crean los ejercicios del plan que todavía no tenés (D-138). Devuelve false si hay una sesión en curso.
 */
export async function replacePlan(db: GymDB, days: Omit<PlanDay, 'id'>[], pool: Exercise[] = []): Promise<boolean> {
  if ((await db.sessions.where('status').equals('in_progress').count()) === 0) await snapshotBeforeChange(await exportBackup(db), 'reemplazar el plan')
  return db.transaction('rw', [db.planDays, db.sessions, db.mesocycles, db.exercises, db.zoneIssues], async () => {
    if ((await db.sessions.where('status').equals('in_progress').count()) > 0) return false
    await addMissing(db, days, pool)
    const existing = await db.planDays.toArray()
    const idByWeekday = new Map(existing.map((d) => [d.weekday, d.id]))
    await forgetZoneChanges(db, () => true)
    await db.planDays.clear()
    await db.planDays.bulkPut(days.map((d) => ({ ...d, id: idByWeekday.get(d.weekday) ?? `plan-${d.weekday}` })))
    for (const m of await db.mesocycles.where('status').equals('active').toArray()) {
      if (m.nextPlan) { const { nextPlan: _n, ...rest } = m; await db.mesocycles.put(rest) }
    }
    return true
  })
}

/** Ignora una acción de la revisión semanal (D-122) por esta semana. La clave ya trae la semana (`reviewKey`). */
export async function dismissReviewAction(db: GymDB, key: string): Promise<void> {
  await db.meta.put({ key, value: true })
}
