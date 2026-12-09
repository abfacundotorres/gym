import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { exportBackup } from '../backup'
import { createDB, type GymDB } from '../db'
import { backupSchema, seedSchema } from '../schemas'
import { seedToData } from '../seedImport'
import { startSession } from '../sessionRepo'
import type { MuscleFeedback, Muscle, PlanDay, Session } from '../../engine/types'

const seed = seedToData(seedSchema.parse(fixture), 0)
const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [
  { exerciseId: 'incline_db_press', sets: 3, alt: [] },
  { exerciseId: 'curl_incline_db', sets: 3, alt: [] },
] }
let db: GymDB
afterEach(() => db?.delete())
let n = 0
const past = (date: string, reps: number, exerciseId: string, feedback?: Partial<Record<Muscle, MuscleFeedback>>): Session => ({
  id: `h-${date}-${exerciseId}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId, sets: [0, 1, 2].map(() => ({ id: `q${n++}`, type: 'W' as const, weight: 20, reps })) }], exerciseIds: [exerciseId], ...(feedback ? { feedback } : {}),
})
const history = async () => {
  await db.exercises.bulkPut(seed.exercises)
  // Press: progresa y la carga fue "fácil". Curl: progresa, pero la carga fue "pesada".
  await db.sessions.bulkPut([
    past('2026-10-19', 7, 'incline_db_press'), past('2026-10-26', 8, 'incline_db_press'), past('2026-11-02', 9, 'incline_db_press'),
    past('2026-11-09', 10, 'incline_db_press', { chest: { work: 1 } }),
    past('2026-10-19', 7, 'curl_incline_db'), past('2026-10-26', 8, 'curl_incline_db'), past('2026-11-02', 9, 'curl_incline_db'),
    past('2026-11-09', 10, 'curl_incline_db', { biceps: { work: 3 } }),
  ])
}
const start = (deload: boolean) => startSession(db, plan, '2026-11-16', null, undefined, 1, deload)

describe('deload por ejercicio en la sesión (D-100)', () => {
  it('en deload guarda los ejercicios livianos (fácil y sin estancarse), no los pesados', async () => {
    db = createDB('dmix-1')
    await history()
    const s = await start(true)
    expect(s.lightDeload).toEqual(['incline_db_press'])
    expect((await db.sessions.get(s.id))?.lightDeload).toEqual(['incline_db_press'])
  })
  it('sin deload no se calcula nada', async () => {
    db = createDB('dmix-2')
    await history()
    expect(await start(false)).not.toHaveProperty('lightDeload')
  })
  it('sin historial ni respuestas, todo es deload completo', async () => {
    db = createDB('dmix-3')
    await db.exercises.bulkPut(seed.exercises)
    expect(await start(true)).not.toHaveProperty('lightDeload')
  })
  it('sobrevive al backup', async () => {
    db = createDB('dmix-4')
    await history()
    const s = await start(true)
    const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
    expect(back.data.sessions.find((x) => x.id === s.id)).toMatchObject({ lightDeload: ['incline_db_press'] })
  })
})
