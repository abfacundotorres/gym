import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { exportBackup } from '../backup'
import { createDB, type GymDB } from '../db'
import { backupSchema } from '../schemas'
import { setFeedback, startSession } from '../sessionRepo'
import type { PlanDay } from '../../engine/types'

const plan: PlanDay = { id: 'p', name: 'Lunes: Torso', weekday: 1, items: [{ exerciseId: 'b', sets: 3, alt: [] }] }
let db: GymDB
afterEach(() => db?.delete())
const get = async (id: string) => (await db.sessions.get(id))!

describe('guardar el feedback (D-92)', () => {
  it('guarda pump y carga por músculo, sin pisar la otra respuesta', async () => {
    db = createDB('fb-1')
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1)
    await setFeedback(db, s.id, 'chest', 'pump', 3)
    await setFeedback(db, s.id, 'chest', 'work', 2)
    await setFeedback(db, s.id, 'lats', 'work', 1)
    expect((await get(s.id)).feedback).toEqual({ chest: { pump: 3, work: 2 }, lats: { work: 1 } })
  })
  it('sacar una respuesta la borra, y sin ninguna el campo desaparece', async () => {
    db = createDB('fb-2')
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1)
    await setFeedback(db, s.id, 'chest', 'pump', 2)
    await setFeedback(db, s.id, 'chest', 'work', 3)
    await setFeedback(db, s.id, 'chest', 'pump', null)
    expect((await get(s.id)).feedback).toEqual({ chest: { work: 3 } })
    await setFeedback(db, s.id, 'chest', 'work', null)
    expect(await get(s.id)).not.toHaveProperty('feedback')
  })
  it('el backup lo exporta y lo vuelve a leer', async () => {
    db = createDB('fb-3')
    const s = await startSession(db, plan, '2026-11-09', null, undefined, 1)
    await setFeedback(db, s.id, 'quads', 'pump', 1)
    const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
    expect(back.data.sessions[0]).toMatchObject({ feedback: { quads: { pump: 1 } } })
  })
})
