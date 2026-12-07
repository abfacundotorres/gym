import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { backupSchema } from '../schemas'
import { createDB, type GymDB } from '../db'
import { exportBackup } from '../backup'
import { startSession } from '../sessionRepo'
import { exposuresOf } from '../../engine/history'
import type { PlanDay } from '../../engine/types'

const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 3, alt: [] }] }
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
})
