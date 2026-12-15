import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { CATALOG } from '../../engine/catalog'
import { createDB, type GymDB } from '../db'
import { addCatalogExercise } from '../exerciseRepo'

let n = 0
const dbs: GymDB[] = []
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

describe('addCatalogExercise (D-127)', () => {
  it('crea el ejercicio sin historial y no lo pisa si ya existe', async () => {
    const db = createDB(`catalog-${n++}`)
    dbs.push(db)
    const entry = CATALOG.find((c) => c.id === 'rdl_smith')!
    const ex = await addCatalogExercise(db, entry)
    expect(ex).toMatchObject({ id: 'rdl_smith', family: 'bisagra_cadera', unit: 'per_side' })
    await db.exercises.put({ ...ex, name: 'Mi rumano', range: [6, 8] })
    const again = await addCatalogExercise(db, entry)
    expect(again.name).toBe('Mi rumano')
    expect((await db.exercises.get('rdl_smith'))!.range).toEqual([6, 8])
    expect(await db.sessions.count()).toBe(0)
  })
  it('no comparte referencias con el catálogo', async () => {
    const db = createDB(`catalog-${n++}`)
    dbs.push(db)
    const ex = await addCatalogExercise(db, CATALOG[0]!)
    ex.primary.push('chest')
    expect(CATALOG[0]!.primary).not.toContain('chest')
  })
})
