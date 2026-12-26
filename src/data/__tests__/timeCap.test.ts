import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import type { PlanDay } from '../../engine/types'
import { exportBackup } from '../backup'
import { createDB } from '../db'
import { backupSchema } from '../schemas'
import { startSession } from '../sessionRepo'

it('empezar con el tiempo ajustado deja solo lo que entra, y viaja en el backup (D-141)', async () => {
  const db = createDB('time-cap')
  const plan: PlanDay = { id: 'd', name: 'D', weekday: 1, items: ['a', 'b', 'c'].map((exerciseId) => ({ exerciseId, sets: 4, alt: [] })) }
  const timeCap = { minutes: 30, sets: { a: 2, c: 3 } }
  const s = await startSession(db, plan, '2026-11-09', null, undefined, 1, false, false, undefined, { timeCap, rampWeek: 3 })
  expect(s.items.map((i) => i.exerciseId)).toEqual(['a', 'c'])
  expect(s.exerciseIds).toEqual(['a', 'c'])
  expect(s.setsDelta).toBeUndefined()
  const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
  expect(back.data.sessions[0]!.timeCap).toEqual(timeCap)
  await db.delete()
})
