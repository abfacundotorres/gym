import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../__fixtures__/seed.fixture.json'
import { applyImport, parseImportText } from '../backup'
import { createDB, type GymDB } from '../db'
import { replacePlan } from '../planRepo'
import { listSnapshots } from '../safety'
import { buildPlan } from '../../engine/planBuilder'
import { defaultSettings } from '../../engine/types'

let n = 0
const dbs: GymDB[] = []
async function seeded() {
  const db = createDB(`pbuilder-${n++}`)
  dbs.push(db)
  const r = parseImportText(JSON.stringify(fixture), 0)
  if (!r.ok) throw new Error(r.error)
  await applyImport(db, r.data, 'merge')
  return db
}
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

async function proposal(db: GymDB, weekdays: number[]) {
  const exercises = await db.exercises.toArray()
  return buildPlan({ weekdays, priority: [], exercises, usage: new Map(), volumeTarget: defaultSettings().volumeTarget })
}

describe('replacePlan (D-118)', () => {
  it('reemplaza los días, conserva el id de los días que coinciden, no toca el historial y borra la plantilla del bloque siguiente', async () => {
    const db = await seeded()
    const old = await db.planDays.toArray()
    const sessions = await db.sessions.count()
    const meso = (await db.mesocycles.where('status').equals('active').first())!
    await db.mesocycles.put({ ...meso, nextPlan: old })
    const keep = old[0]!
    const days = await proposal(db, [keep.weekday, (keep.weekday + 3) % 7])
    expect(await replacePlan(db, days)).toBe(true)
    const now = await db.planDays.toArray()
    expect(now).toHaveLength(2)
    expect(now.find((d) => d.weekday === keep.weekday)!.id).toBe(keep.id)
    expect(now.find((d) => d.weekday !== keep.weekday)!.id).toMatch(/^plan-\d$/)
    expect(now.every((d) => d.items.length > 0)).toBe(true)
    expect(await db.sessions.count()).toBe(sessions)
    expect((await db.mesocycles.get(meso.id))!.nextPlan).toBeUndefined()
    // antes de reemplazar quedó una copia con el plan viejo
    const copy = (await listSnapshots()).find((c) => c.reason === 'reemplazar el plan')!
    expect(copy.backup.data.planDays.map((d) => d.id).sort()).toEqual(old.map((d) => d.id).sort())
    expect(copy.sessions).toBe(sessions)
  })
  it('no hace nada si hay una sesión en curso', async () => {
    const db = await seeded()
    const before = await db.planDays.toArray()
    const s = (await db.sessions.toArray())[0]!
    await db.sessions.put({ ...s, id: 'en-curso', status: 'in_progress' })
    const copies = (await listSnapshots()).length
    expect(await replacePlan(db, await proposal(db, [1, 4]))).toBe(false)
    expect((await listSnapshots()).length).toBe(copies) // sin cambio no hay copia
    expect(await db.planDays.toArray()).toEqual(before)
  })
})
