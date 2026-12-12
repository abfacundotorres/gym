import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../__fixtures__/seed.fixture.json'
import { applyImport, exportBackup, getSettings, parseImportText } from '../backup'
import { createDB, type GymDB } from '../db'
import { saveNutrition } from '../settingsRepo'

let n = 0
const dbs: GymDB[] = []
async function seeded() {
  const db = createDB(`nutrition-${n++}`)
  dbs.push(db)
  const r = parseImportText(JSON.stringify(fixture), 0)
  if (!r.ok) throw new Error(r.error)
  await applyImport(db, r.data, 'merge')
  return db
}
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

describe('calorías anotadas (D-117)', () => {
  it('se guardan, no pisan el resto de los ajustes, viajan en el backup y se borran', async () => {
    const db = await seeded()
    const before = await getSettings(db)
    await saveNutrition(db, 2800.4, '2026-11-09')
    expect((await getSettings(db)).nutrition).toEqual({ kcal: 2800, since: '2026-11-09' })
    expect((await getSettings(db)).kgPerBrick).toBe(before.kgPerBrick)

    const text = JSON.stringify(await exportBackup(db))
    const other = createDB(`nutrition-${n++}`)
    dbs.push(other)
    const r = parseImportText(text, 0)
    if (!r.ok) throw new Error(r.error)
    await applyImport(other, r.data, 'replace')
    expect((await getSettings(other)).nutrition).toEqual({ kcal: 2800, since: '2026-11-09' })

    await saveNutrition(db, null, '2026-11-10')
    expect((await getSettings(db)).nutrition).toBeUndefined()
  })
  it('un valor fuera de rango en el backup se rechaza', async () => {
    const db = await seeded()
    await saveNutrition(db, 2800, '2026-11-09')
    const b = await exportBackup(db)
    const bad = { ...b, data: { ...b.data, settings: { ...b.data.settings, nutrition: { kcal: 50, since: '2026-11-09' } } } }
    expect(parseImportText(JSON.stringify(bad), 0).ok).toBe(false)
  })
})
