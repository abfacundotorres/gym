import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import fixture from '../__fixtures__/seed.fixture.json'
import { applyImport, exportBackup, getSettings, parseImportText } from '../backup'
import { createDB, SETTINGS_KEY, type GymDB } from '../db'

let n = 0
const dbs: GymDB[] = []
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

describe('modo esencial (D-125)', () => {
  it('viaja en el backup y sin el campo queda apagado', async () => {
    const db = createDB(`essential-${n++}`)
    dbs.push(db)
    const r = parseImportText(JSON.stringify(fixture), 0)
    if (!r.ok) throw new Error(r.error)
    await applyImport(db, r.data, 'merge')
    expect((await getSettings(db)).essential).toBeUndefined()

    await db.settings.put({ key: SETTINGS_KEY, value: { ...(await getSettings(db)), essential: true } })
    const other = createDB(`essential-${n++}`)
    dbs.push(other)
    const r2 = parseImportText(JSON.stringify(await exportBackup(db)), 0)
    if (!r2.ok) throw new Error(r2.error)
    await applyImport(other, r2.data, 'replace')
    expect((await getSettings(other)).essential).toBe(true)
  })
})
