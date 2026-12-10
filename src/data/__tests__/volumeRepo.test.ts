import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { getSettings } from '../backup'
import { createDB, type GymDB } from '../db'
import { setVolumeMax } from '../volumeRepo'

let db: GymDB
afterEach(() => db?.delete())

describe('máximo de series semanales (D-108)', () => {
  it('cambia solo el máximo del músculo', async () => {
    db = createDB('vol-1')
    await setVolumeMax(db, 'chest', 10)
    const s = await getSettings(db)
    expect(s.volumeTarget.chest).toEqual([6, 10])
    expect(s.volumeTarget.lats).toEqual([6, 12])
  })
  it('nunca por debajo del mínimo ni con valores inválidos', async () => {
    db = createDB('vol-2')
    await setVolumeMax(db, 'chest', 5)
    await setVolumeMax(db, 'chest', Number.NaN)
    expect((await getSettings(db)).volumeTarget.chest).toEqual([6, 12])
    await setVolumeMax(db, 'chest', 6)
    expect((await getSettings(db)).volumeTarget.chest).toEqual([6, 6])
  })
})
