import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { CATALOG } from '../../engine/catalog'
import type { Exercise, PlanDay } from '../../engine/types'
import { createDB, type GymDB } from '../db'
import { addPlanDay, removePlanDay, renamePlanDay, replacePlan } from '../planRepo'
import { startSession } from '../sessionRepo'

const day = (id: string, weekday: number, ex: string): PlanDay => ({ id, name: id, weekday, items: [{ exerciseId: ex, sets: 3, alt: [] }] })
const cat = (id: string): Exercise => structuredClone(CATALOG.find((c) => c.id === id)!)
let db: GymDB
afterEach(() => db?.delete())
async function setup(name: string) {
  db = createDB(name)
  await db.exercises.add({ ...cat('ohp_db'), name: 'El mío' })
  await db.planDays.bulkAdd([day('lunes', 1, 'ohp_db'), day('jueves', 4, 'ohp_db')])
}

describe('días del plan (D-137)', () => {
  it('suma un día y crea solo los ejercicios que faltan, sin pisar los tuyos', async () => {
    await setup('days-add')
    const nuevo = { name: ' ', weekday: 6, items: [...day('x', 6, 'ohp_db').items, { exerciseId: 'pec_deck', sets: 3, alt: ['fly_db'] }] }
    expect(await addPlanDay(db, nuevo, [cat('ohp_db'), cat('pec_deck'), cat('fly_db'), cat('squat_barbell')])).toBe(true)
    expect(await db.planDays.get('plan-6')).toMatchObject({ name: 'Día nuevo', weekday: 6 })
    expect((await db.exercises.toCollection().primaryKeys()).sort()).toEqual(['fly_db', 'ohp_db', 'pec_deck'])
    expect((await db.exercises.get('ohp_db'))!.name).toBe('El mío')
  })
  it('no suma un día vacío, ocupado ni con una sesión en curso', async () => {
    await setup('days-no')
    expect(await addPlanDay(db, { name: 'x', weekday: 2, items: [] })).toBe(false)
    expect(await addPlanDay(db, day('x', 1, 'ohp_db'))).toBe(false)
    await startSession(db, day('lunes', 1, 'ohp_db'), '2026-11-09', null)
    expect(await addPlanDay(db, day('x', 2, 'ohp_db'))).toBe(false)
    expect(await removePlanDay(db, 'lunes')).toBe(false)
    expect(await db.planDays.count()).toBe(2)
  })
  it('renombra; un nombre vacío no cambia nada', async () => {
    await setup('days-name')
    await renamePlanDay(db, 'lunes', ' Torso ')
    await renamePlanDay(db, 'jueves', '  ')
    expect((await db.planDays.toArray()).map((d) => d.name).sort()).toEqual(['Torso', 'jueves'])
  })
  it('quita un día, también de la plantilla del bloque siguiente, pero no el último', async () => {
    await setup('days-rm')
    await db.mesocycles.put({ id: 'm', startDate: '2026-11-02', accumulationWeeks: 5, deloadWeeks: 1, status: 'active', notes: '', nextPlan: [day('lunes', 1, 'ohp_db'), day('jueves', 4, 'ohp_db')] })
    expect(await removePlanDay(db, 'lunes')).toBe(true)
    expect((await db.planDays.toArray()).map((d) => d.id)).toEqual(['jueves'])
    expect((await db.mesocycles.get('m'))!.nextPlan!.map((d) => d.id)).toEqual(['jueves'])
    expect(await removePlanDay(db, 'jueves')).toBe(false)
    expect(await db.planDays.count()).toBe(1)
  })
  it('reemplazar el plan también crea los que faltan', async () => {
    await setup('days-replace')
    expect(await replacePlan(db, [day('x', 1, 'pec_deck')], [cat('pec_deck'), cat('fly_db')])).toBe(true)
    expect(await db.planDays.toArray()).toMatchObject([{ id: 'lunes', items: [{ exerciseId: 'pec_deck' }] }])
    expect(await db.exercises.get('pec_deck')).toBeTruthy()
    expect(await db.exercises.get('fly_db')).toBeUndefined()
  })
})
