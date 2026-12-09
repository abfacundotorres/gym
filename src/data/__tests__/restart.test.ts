import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { createDB, type GymDB } from '../db'
import { dismissRestartOffer, META_RESTART_DISMISSED, restartMesocycle } from '../planRepo'
import type { Mesocycle, PlanDay } from '../../engine/types'

let db: GymDB
afterEach(() => db?.delete())
const draft: PlanDay[] = [{ id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 4, alt: [] }] }]
const meso: Mesocycle = { id: 'meso-2026-10-05', startDate: '2026-10-05', accumulationWeeks: 4, deloadWeeks: 2, status: 'active', notes: 'x', phase: 'cut', nextPlan: draft }

describe('reinicio del bloque (D-99)', () => {
  it('cierra el bloque y abre uno nuevo desde el lunes de esta semana, con el mismo largo y fase', async () => {
    db = createDB('restart-1')
    await db.mesocycles.put(meso)
    const next = await restartMesocycle(db, meso, '2026-11-04', 28) // un miércoles
    expect(next).toMatchObject({ startDate: '2026-11-02', accumulationWeeks: 4, deloadWeeks: 2, status: 'active', phase: 'cut', notes: 'Reinicio tras 28 días sin entrenar' })
    const all = await db.mesocycles.toArray()
    expect(all.find((m) => m.id === meso.id)?.status).toBe('finished')
    expect(all.filter((m) => m.status === 'active')).toHaveLength(1)
  })
  it('la plantilla del bloque siguiente pasa al nuevo y el plan de ejercicios no cambia', async () => {
    db = createDB('restart-2')
    await db.mesocycles.put(meso)
    await db.planDays.put({ ...draft[0]!, items: [{ exerciseId: 'b', sets: 3, alt: [] }] })
    const next = await restartMesocycle(db, meso, '2026-11-04', 28)
    expect((await db.mesocycles.get(next.id))?.nextPlan).toEqual(draft)
    expect((await db.mesocycles.get(meso.id))?.nextPlan).toBeUndefined()
    expect((await db.planDays.get('p'))?.items[0]?.sets).toBe(3)
  })
  it('sin plantilla preparada, el nuevo no trae ninguna', async () => {
    db = createDB('restart-3')
    const { nextPlan: _n, ...sin } = meso
    await db.mesocycles.put(sin)
    const next = await restartMesocycle(db, sin, '2026-11-04', 28)
    expect(next).not.toHaveProperty('nextPlan')
  })
  it('"seguir donde estaba" guarda la semana', async () => {
    db = createDB('restart-4')
    await dismissRestartOffer(db, '2026-11-04')
    expect((await db.meta.get(META_RESTART_DISMISSED))?.value).toBe('2026-11-02')
  })
})
