import { describe, expect, it } from 'vitest'
import { availableCatalog, CATALOG } from '../catalog'
import { guideFor } from '../exerciseGuide'
import { MUSCLES, UNITS } from '../types'
import { validNewExercise } from '../planEdit'

describe('catálogo de ejercicios', () => {
  it('ids y nombres únicos, y cada uno es válido para la app', () => {
    expect(new Set(CATALOG.map((c) => c.id)).size).toBe(CATALOG.length)
    expect(new Set(CATALOG.map((c) => c.name)).size).toBe(CATALOG.length)
    for (const c of CATALOG) {
      expect(validNewExercise(c), c.id).toBe(true)
      expect(UNITS).toContain(c.unit)
      for (const m of [...c.primary, ...c.secondary]) expect(MUSCLES, c.id).toContain(m)
      expect(c.primary.some((m) => c.secondary.includes(m)), c.id).toBe(false)
    }
  })
  it('todas las familias del catálogo tienen ficha de técnica', () => {
    for (const c of CATALOG) expect(guideFor(c), c.id).not.toBeNull()
  })
  it('los de unidad por lado traen la barra solo si la conocemos', () => {
    expect(CATALOG.find((c) => c.id === 'hip_thrust_barbell')!.barKg).toBe(20)
    expect(CATALOG.find((c) => c.id === 'rdl_smith')!.barKg).toBeUndefined()
  })
  it('availableCatalog saca los que ya tenés, por id o por nombre sin importar tildes ni mayúsculas, aunque estén archivados', () => {
    const all = availableCatalog([])
    expect(all).toHaveLength(CATALOG.length)
    const sin = availableCatalog([{ id: 'rdl_smith', name: 'otro' }, { id: 'x', name: 'HIP THRUST (máquina)' }, { id: 'y', name: 'camilla femoral acóstado' }])
    expect(sin.map((c) => c.id)).not.toContain('rdl_smith')
    expect(sin.map((c) => c.id)).not.toContain('hip_thrust_machine')
    expect(sin.map((c) => c.id)).not.toContain('leg_curl_lying') // "acóstado" y "acostado" son el mismo nombre
    expect(sin.map((c) => c.id)).toContain('rdl_dumbbell')
    expect(sin).toHaveLength(CATALOG.length - 3)
  })
  it('availableCatalog sale ordenado por nombre', () => {
    const names = availableCatalog([]).map((c) => c.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
  })
})
