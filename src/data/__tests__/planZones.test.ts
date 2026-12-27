import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import type { Exercise, PlanDay } from '../../engine/types'
import { createDB } from '../db'
import { removePlanDay, replacePlan } from '../planRepo'
import { applyZoneAdjustments, markZone, resolveZone, revertZoneChanges } from '../zoneRepo'

const ex = (id: string): Exercise => ({ id, name: id, family: id, primary: ['quads'], secondary: [], unit: 'kg', repRange: [8, 12], increment: 2.5, restSec: 120, warmup: 'none', archived: false, sharedStation: false } as unknown as Exercise)
const day = (weekday: number, sets: number): PlanDay => ({ id: `plan-${weekday}`, name: `D${weekday}`, weekday, items: [{ exerciseId: 'squat', sets, alt: [] }] })
let n = 0
async function setup() {
  const db = createDB(`plan-zones-${n++}`)
  await db.exercises.add(ex('squat'))
  await db.planDays.bulkAdd([day(1, 4), day(4, 4)])
  const issue = await markZone(db, { zone: 'knee', severity: 'molestia', startedOn: '2026-11-02' })
  await applyZoneAdjustments(db, 'knee', [1, 4].map((w) => ({ kind: 'sets' as const, planDayId: `plan-${w}`, exerciseId: 'squat', from: 4, to: 3 })))
  return { db, issue }
}

it('reemplazar el plan olvida los ajustes por molestia del plan viejo: deshacerlos no toca el nuevo (D-140)', async () => {
  const { db, issue } = await setup()
  expect(await replacePlan(db, [day(1, 3)], [ex('squat')])).toBe(true)
  await resolveZone(db, 'knee', '2026-11-20')
  await revertZoneChanges(db, issue.id)
  expect((await db.planDays.get('plan-1'))!.items[0]!.sets).toBe(3)
  const after = (await db.zoneIssues.get(issue.id))!
  expect(after.planChanges).toBeUndefined()
  expect(after.zone).toBe('knee') // la molestia sigue anotada
  await db.delete()
})

it('quitar un día olvida solo los ajustes de ese día', async () => {
  const { db, issue } = await setup()
  await removePlanDay(db, 'plan-1')
  expect((await db.zoneIssues.get(issue.id))!.planChanges!.map((c) => c.planDayId)).toEqual(['plan-4'])
  await db.delete()
})
