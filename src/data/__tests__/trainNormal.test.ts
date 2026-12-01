import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { createDB, type GymDB } from '../db'
import { postponeDeloadThisWeek } from '../planRepo'
import { startSession, trainNormal } from '../sessionRepo'
import type { Mesocycle, PlanDay } from '../../engine/types'
import { isDeloadWeek } from '../../engine/periodization'

const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 3, alt: [] }] }
// meso de 5 semanas de acumulación + 1 de deload desde el 19/10: el deload cae en la semana del 23/11
const meso: Mesocycle = { id: 'm', startDate: '2026-10-19', accumulationWeeks: 5, deloadWeeks: 1, status: 'active', notes: '' }
let db: GymDB
afterEach(() => db?.delete())

async function withFiveWeeks(name: string) {
  db = createDB(name)
  await db.mesocycles.put(meso)
  for (const d of ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16']) {
    const s = await startSession(db, plan, d, 'm', undefined, 1)
    await db.sessions.put({ ...s, status: 'finished', finishedAt: 2 })
  }
}

describe('entrenar normal en una semana de deload (D-85)', () => {
  it('la sesión deja de ser de deload y el deload pasa a la semana siguiente', async () => {
    await withFiveWeeks('normal-1')
    const s = await startSession(db, plan, '2026-11-24', 'm', undefined, 1, true)
    expect(s.deload).toBe(true)
    expect(isDeloadWeek(meso, await db.sessions.toArray(), '2026-11-24')).toBe(true)

    await trainNormal(db, s.id)
    const after = (await db.sessions.get(s.id))!
    expect('deload' in after).toBe(false)
    expect(after.status).toBe('in_progress') // no toca nada más de la sesión
    const m = (await db.mesocycles.get('m'))!
    expect(m.deloadFrom).toBe('2026-11-30')
    expect(isDeloadWeek(m, await db.sessions.toArray(), '2026-11-24')).toBe(false)
  })

  it('si la semana no figuraba como deload, solo cambia la sesión', async () => {
    await withFiveWeeks('normal-2')
    const s = await startSession(db, plan, '2026-11-17', 'm', undefined, 1, true) // sesión marcada por error en la semana 5
    await trainNormal(db, s.id)
    expect((await db.mesocycles.get('m'))!.deloadFrom).toBeUndefined()
    expect('deload' in (await db.sessions.get(s.id))!).toBe(false)
  })

  it('una sesión que ya no existe no rompe nada', async () => {
    await withFiveWeeks('normal-3')
    await expect(trainNormal(db, 'no-existe')).resolves.toBeUndefined()
  })

  it('postponeDeloadThisWeek guarda el lunes siguiente', async () => {
    await withFiveWeeks('normal-4')
    await postponeDeloadThisWeek(db, meso, '2026-11-25')
    expect((await db.mesocycles.get('m'))!.deloadFrom).toBe('2026-11-30')
  })
})
