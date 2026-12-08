import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { exportBackup } from '../backup'
import { createDB, type GymDB } from '../db'
import { backupSchema } from '../schemas'
import { startSession } from '../sessionRepo'
import type { PlanDay } from '../../engine/types'

const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 3, alt: [] }] }
let db: GymDB
afterEach(() => db?.delete())
const start = (factors?: ('heat' | 'sick')[]) => startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, factors ? { factors } : {})

describe('factores del día en la sesión (D-95)', () => {
  it('se guardan y sobreviven al backup', async () => {
    db = createDB('fx-1')
    const s = await start(['heat', 'sick'])
    expect((await db.sessions.get(s.id))?.factors).toEqual(['heat', 'sick'])
    const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
    expect(back.data.sessions[0]).toMatchObject({ factors: ['heat', 'sick'] })
  })
  it('sin factores no agrega el campo', async () => {
    db = createDB('fx-2')
    expect(await start()).not.toHaveProperty('factors')
    expect(await start([])).not.toHaveProperty('factors')
  })
})
