import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { backupSchema, seedSchema } from '../schemas'
import { seedToData } from '../seedImport'
import { createDB, type GymDB } from '../db'
import { exportBackup } from '../backup'
import { startSession } from '../sessionRepo'
import type { PlanDay, Session } from '../../engine/types'

const seed = seedToData(seedSchema.parse(fixture), 0)
const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'bench_flat_barbell', sets: 2, alt: [] }] }
let db: GymDB
afterEach(() => db?.delete())
let n = 0
const past = (date: string, fb?: Session['feedback']): Session => ({
  id: `h-${date}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: 'bench_flat_barbell', sets: [0, 1].map(() => ({ id: `q${n++}`, type: 'W' as const, weight: 60, reps: 8 })) }],
  exerciseIds: ['bench_flat_barbell'], ...(fb ? { feedback: fb } : {}),
})
const seedHistory = async () => {
  await db.exercises.bulkPut(seed.exercises)
  await db.sessions.bulkPut([past('2026-11-02'), past('2026-11-05', { chest: { pump: 3, work: 2 } })])
}
const start = (today: Parameters<typeof startSession>[9], deload = false, comeback?: number) =>
  startSession(db, plan, '2026-11-09', null, undefined, 1, deload, false, comeback, today)

describe('series de hoy según cómo viene el músculo (D-93)', () => {
  it('guarda +1 en la sesión y sobrevive al backup', async () => {
    db = createDB('ramp-1')
    await seedHistory()
    const s = await start({ rampWeek: 3 })
    expect(s.setsDelta).toEqual({ bench_flat_barbell: 1 })
    expect(await db.sessions.get(s.id)).toMatchObject({ setsDelta: { bench_flat_barbell: 1 } })
    const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
    expect(back.data.sessions.find((x) => x.id === s.id)).toMatchObject({ setsDelta: { bench_flat_barbell: 1 } })
  })
  it('sin semana de rampa, en deload o en vuelta no calcula nada', async () => {
    db = createDB('ramp-2')
    await seedHistory()
    expect(await start({})).not.toHaveProperty('setsDelta')
    expect(await start({ rampWeek: null })).not.toHaveProperty('setsDelta')
    expect(await start({ rampWeek: 3 }, true)).not.toHaveProperty('setsDelta')
    expect(await start({ rampWeek: 3 }, false, 20)).not.toHaveProperty('setsDelta')
  })
  it('con agujetas o a duras penas no suma', async () => {
    db = createDB('ramp-3')
    await seedHistory()
    expect(await start({ rampWeek: 3, offDay: true })).not.toHaveProperty('setsDelta')
    expect(await start({ rampWeek: 3, soreness: { chest: 1 } })).not.toHaveProperty('setsDelta')
  })
})
