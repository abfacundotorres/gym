import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { backupSchema, seedSchema } from '../schemas'
import { seedToData } from '../seedImport'
import { createDB, type GymDB } from '../db'
import { exportBackup } from '../backup'
import { startSession, swapExercise } from '../sessionRepo'
import type { PlanDay } from '../../engine/types'

const seed = seedToData(seedSchema.parse(fixture), 0)
const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [
  { exerciseId: 'bench_flat_barbell', sets: 3, alt: [] },
  { exerciseId: 'curl_incline_db', sets: 3, alt: ['curl_cable_low'] },
] }
let db: GymDB
afterEach(() => db?.delete())

describe('agujetas y cansancio en la sesión (D-90)', () => {
  it('se guardan en la sesión y cada ejercicio queda con el nivel de su músculo', async () => {
    db = createDB('sore-1')
    await db.exercises.bulkPut(seed.exercises)
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, { soreness: { chest: 2 }, offDay: true })
    expect(s.soreness).toEqual({ chest: 2 })
    expect(s.offDay).toBe(true)
    expect(s.items.map((i) => i.sore)).toEqual([2, undefined])
    expect(await db.sessions.get(s.id)).toMatchObject({ soreness: { chest: 2 }, offDay: true })
  })

  it('sin nada marcado no agrega campos', async () => {
    db = createDB('sore-2')
    await db.exercises.bulkPut(seed.exercises)
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, { soreness: {} })
    expect(s).not.toHaveProperty('soreness')
    expect(s).not.toHaveProperty('offDay')
    expect(s.items.every((i) => !('sore' in i))).toBe(true)
  })

  it('al cambiar de variante, la nueva toma las agujetas de su propio músculo', async () => {
    db = createDB('sore-3')
    await db.exercises.bulkPut(seed.exercises)
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, { soreness: { biceps: 3 } })
    expect(s.items[1]!.sore).toBe(3)
    await swapExercise(db, s.id, 1, 'curl_cable_low')
    expect((await db.sessions.get(s.id))!.items[1]).toMatchObject({ exerciseId: 'curl_cable_low', sore: 3 })
    // a un ejercicio de otro músculo no se le pegan
    await swapExercise(db, s.id, 1, 'bench_flat_barbell')
    expect((await db.sessions.get(s.id))!.items[1]!.sore).toBeUndefined()
  })

  it('el backup lo exporta y lo vuelve a leer', async () => {
    db = createDB('sore-4')
    await db.exercises.bulkPut(seed.exercises)
    await startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, { soreness: { chest: 1 }, offDay: true })
    const backup = await exportBackup(db)
    const back = backupSchema.parse(JSON.parse(JSON.stringify(backup)))
    expect(back.data.sessions[0]).toMatchObject({ offDay: true, soreness: { chest: 1 } })
    expect(back.data.sessions[0]!.items[0]).toMatchObject({ sore: 1 })
  })
})
