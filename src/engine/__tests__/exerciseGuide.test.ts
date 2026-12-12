import { describe, expect, it } from 'vitest'
import { GUIDES, guideFor } from '../exerciseGuide'
import seed from '../../data/__fixtures__/seed.fixture.json'

describe('exerciseGuide', () => {
  it('cada ficha tiene contenido completo', () => {
    for (const [family, g] of Object.entries(GUIDES)) {
      expect(g.cues.length, family).toBeGreaterThanOrEqual(3)
      expect(g.mistakes.length, family).toBeGreaterThanOrEqual(2)
      expect(g.feel.length, family).toBeGreaterThan(10)
      expect(g.ifBothers.length, family).toBeGreaterThan(10)
    }
  })
  it('todas las familias de fuerza del catálogo tienen ficha; el cardio no', () => {
    for (const e of seed.exercises as { id: string; family: string; cardio?: boolean }[]) {
      if (e.cardio) expect(guideFor({ family: e.family, cardio: true }), e.id).toBeNull()
      else expect(guideFor({ family: e.family }), e.id).not.toBeNull()
    }
  })
  it('una familia propia sin ficha devuelve null', () => {
    expect(guideFor({ family: 'inventada' })).toBeNull()
  })
})
