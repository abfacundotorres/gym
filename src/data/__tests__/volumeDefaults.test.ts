import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { MUSCLES, defaultSettings, type Muscle } from '../../engine/types'
import { createDB, SETTINGS_KEY, type GymDB } from '../db'
import { NEW_DEFAULT, migrateVolumeDefault } from '../volumeDefaults'

let db: GymDB
afterEach(() => db?.delete())

const target = (lo: number, hi: number) => Object.fromEntries(MUSCLES.map((m) => [m, [lo, hi]])) as Record<Muscle, [number, number]>
const put = (volumeTarget: Record<Muscle, [number, number]>) => db.settings.put({ key: SETTINGS_KEY, value: { ...defaultSettings(), volumeTarget } })
const read = async () => (await db.settings.get(SETTINGS_KEY))!.value.volumeTarget

describe('objetivo de volumen por defecto (D-89)', () => {
  it('el valor por defecto nuevo es 6-12', () => {
    expect(defaultSettings().volumeTarget.chest).toEqual([6, 12])
    expect(NEW_DEFAULT).toEqual([6, 12])
  })

  it('con todos los músculos en 10-20 (sin tocar) pasa a 6-12, y solo una vez', async () => {
    db = createDB('vol-1')
    await put(target(10, 20))
    expect(await migrateVolumeDefault(db)).toBe(true)
    expect((await read()).quads).toEqual([6, 12])
    // si después lo volvés a poner en 10-20 a propósito, no se pisa de nuevo
    await put(target(10, 20))
    expect(await migrateVolumeDefault(db)).toBe(false)
    expect((await read()).quads).toEqual([10, 20])
  })

  it('si cambiaste aunque sea un músculo, no se mueve nada', async () => {
    db = createDB('vol-2')
    const t = target(10, 20)
    t.biceps = [8, 16]
    await put(t)
    expect(await migrateVolumeDefault(db)).toBe(false)
    expect(await read()).toEqual(t)
  })

  it('sin ajustes guardados no crea nada', async () => {
    db = createDB('vol-3')
    expect(await migrateVolumeDefault(db)).toBe(false)
    expect(await db.settings.get(SETTINGS_KEY)).toBeUndefined()
  })
})

describe('al arrancar la app', () => {
  it('bootDatabase aplica la migración sobre la base real', async () => {
    const { getDB } = await import('../db')
    const { bootDatabase } = await import('../boot')
    const real = getDB()
    await real.settings.put({ key: SETTINGS_KEY, value: { ...defaultSettings(), volumeTarget: target(10, 20) } })
    expect((await bootDatabase()).ok).toBe(true)
    expect((await real.settings.get(SETTINGS_KEY))!.value.volumeTarget.chest).toEqual([6, 12])
    await real.delete()
  })
})
