import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { backupSchema } from '../schemas'
import { createDB, type GymDB } from '../db'
import { exportBackup } from '../backup'
import { startSession, swapExercise } from '../sessionRepo'
import { exposuresOf } from '../../engine/history'
import type { Exercise, PlanDay } from '../../engine/types'

const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 3, alt: [] }] }
const plan2 = (id: string): PlanDay => ({ id: 'p', name: 'Lunes', weekday: 1, items: [{ exerciseId: id, sets: 3, alt: [] }] })
let db: GymDB
afterEach(() => db?.delete())
const start = (name: string, deload: boolean, comeback: number | undefined, rir: number | null) => {
  db = createDB(name)
  return startSession(db, plan, '2026-11-09', null, undefined, 1, deload, false, comeback, { targetRir: rir })
}

describe('la meta de esfuerzo en la sesión (D-91)', () => {
  it('se guarda al empezar y la exposición la trae', async () => {
    const s = await start('rir-1', false, undefined, 2)
    expect(s.targetRir).toBe(2)
    const done = { ...s, status: 'finished' as const, items: [{ exerciseId: 'b', sets: [{ id: 'a', type: 'W' as const, weight: 10, reps: 8 }] }] }
    expect(exposuresOf([done], 'b')[0]).toMatchObject({ targetRir: 2 })
  })
  it('no se guarda en deload, en una vuelta tras una pausa ni sin meta', async () => {
    expect(await start('rir-2', true, undefined, 2)).not.toHaveProperty('targetRir')
    expect(await start('rir-3', false, 15, 2)).not.toHaveProperty('targetRir')
    expect(await start('rir-4', false, undefined, null)).not.toHaveProperty('targetRir')
  })
  it('el backup lo exporta y lo vuelve a leer', async () => {
    await start('rir-5', false, undefined, 3)
    const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
    expect(back.data.sessions[0]).toMatchObject({ targetRir: 3 })
  })
  describe('por tipo de ejercicio (D-103)', () => {
    const ex = (id: string, secondary: Exercise['secondary']): Exercise => ({ id, name: id, family: id, unit: 'total', primary: ['chest'], secondary, range: [8, 12], increment: 2.5, restSec: 90, warmup: 'none' } as never)
    const two: PlanDay = { id: 'p', name: 'Lunes', weekday: 1, items: [{ exerciseId: 'c', sets: 3, alt: [] }, { exerciseId: 'i', sets: 3, alt: [] }] }
    const setup = async (name: string) => {
      db = createDB(name)
      await db.exercises.bulkPut([ex('c', ['triceps']), ex('i', [])])
      return startSession(db, two, '2026-11-09', null, undefined, 1, false, false, undefined, { targetRir: 2 })
    }
    it('el compuesto lleva +1 y el aislado −1, guardados en el ítem; la sesión conserva la base', async () => {
      const s = await setup('rir-t1')
      expect(s.targetRir).toBe(2)
      expect(s.items.map((i) => i.targetRir)).toEqual([3, 1])
    })
    it('la exposición usa la meta del ítem y, sin ella, la de la sesión', async () => {
      const s = await setup('rir-t2')
      const sets = [{ id: 'a', type: 'W' as const, weight: 10, reps: 8 }]
      const done = { ...s, status: 'finished' as const, items: s.items.map((i) => ({ ...i, sets })) }
      expect(exposuresOf([done], 'c')[0]).toMatchObject({ targetRir: 3 })
      expect(exposuresOf([done], 'i')[0]).toMatchObject({ targetRir: 1 })
      const plain = { ...done, items: [{ exerciseId: 'c', sets }] }
      expect(exposuresOf([plain], 'c')[0]).toMatchObject({ targetRir: 2 })
    })
    it('si coincide con la base no se guarda en el ítem', async () => {
      db = createDB('rir-t3')
      await db.exercises.bulkPut([ex('c', ['triceps'])])
      const s = await startSession(db, plan2('c'), '2026-11-09', null, undefined, 1, false, false, undefined, { targetRir: 3 })
      expect(s.items[0]).not.toHaveProperty('targetRir')
    })
    it('al cambiar de ejercicio, el nuevo toma la meta de su tipo', async () => {
      const s = await setup('rir-t4')
      await db.exercises.put(ex('x', []))
      await swapExercise(db, s.id, 0, 'x')
      expect((await db.sessions.get(s.id))!.items[0]!.targetRir).toBe(1)
    })
    it('el backup lo exporta y lo vuelve a leer', async () => {
      await setup('rir-t5')
      const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
      expect(back.data.sessions[0]!.items.map((i) => i.targetRir)).toEqual([3, 1])
    })
  })
})
