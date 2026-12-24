import { describe, expect, it } from 'vitest'
import { explainRecommendation, type WhyInput } from '../why'
import type { Recommendation } from '../progression'

const rec = (o: Partial<Recommendation> = {}): Recommendation => ({
  status: 'same', weight: 20, targets: [10, 10, 10], fatigue: false, repCap: 12, message: '', basedOn: '2026-11-02', ...o,
})
const input = (o: Partial<Omit<WhyInput, 'rec'>> & { rec?: Partial<Recommendation> } = {}): WhyInput => ({
  range: [8, 12], increment: 2.5, deload: false, light: false, comebackDays: null, holdReason: null, ...o, rec: rec(o.rec),
})
const first = (o: Parameters<typeof input>[0]) => explainRecommendation(input(o))[0]!

describe('explainRecommendation', () => {
  it('doble progresión sin tope', () => {
    const t = first({})
    expect(t).toContain('todavía no llegaste a 12 reps')
    expect(t).toContain('(02/11)')
  })
  it('subida', () => {
    const t = first({ rec: { status: 'increase' } })
    expect(t).toContain('12 reps o más en todas las series')
    expect(t).toContain('+2.5')
    expect(t).toContain('8 reps')
  })
  it('salto grande', () => expect(first({ rec: { status: 'ready_big_jump', bigJumpPct: 12 } })).toContain('+12 %'))
  it('salto grande sin porcentaje', () => expect(first({ rec: { status: 'ready_big_jump' } })).toContain('+? %'))
  it('sin historial e insuficiente', () => {
    expect(first({ rec: { status: 'no_history', basedOn: null } })).toContain('No hay historial')
    expect(first({ rec: { status: 'insufficient' } })).toContain('3 series válidas')
  })
  it('una frase por nota de RIR', () => {
    expect(first({ rec: { note: 'spike' } })).toContain('muchas reps de golpe')
    expect(first({ rec: { note: 'rir_defer' } })).toContain('sin reservas')
    expect(first({ rec: { note: 'rir_hold' } })).toContain('más cerca del fallo')
    expect(first({ rec: { note: 'rir_fast' } })).toContain('hasta 2 reps')
    expect(first({ rec: { note: 'rir_discount' } })).toContain('no subieron')
  })
  it('dolor y molestia', () => {
    expect(first({ rec: { pain: 'dolor' } })).toContain('se baja la carga')
    expect(first({ rec: { pain: 'molestia' } })).toContain('se mantiene el peso')
  })
  it('deload y vuelta pisan la progresión', () => {
    expect(first({ deload: true })).toContain('No se aplica la progresión')
    expect(first({ deload: true, light: true })).toContain('venía bien')
    expect(first({ comebackDays: 20, rec: { status: 'increase' } })).toContain('Hace 20 días')
  })
  it('mantener por cómo venís hoy', () => {
    const l = explainRecommendation(input({ rec: { held: true }, holdReason: 'low' }))
    expect(l[1]).toBe('Hoy no se suben cargas: sueño y energía bajos.')
    expect(explainRecommendation(input({ rec: { held: true }, holdReason: 'sore' }))[1]).toContain('agujetas')
    expect(explainRecommendation(input({ rec: { held: true }, holdReason: 'offDay' }))[1]).toContain('cansado')
    expect(explainRecommendation(input({ rec: { held: true }, holdReason: 'factor' }))[1]).toContain('factor')
    expect(explainRecommendation(input({ rec: { held: true } }))[1]).toContain('cómo venís hoy')
    expect(explainRecommendation(input({ rec: { held: true }, deload: true }))).toHaveLength(1)
    expect(explainRecommendation(input({ rec: { held: true }, comebackDays: 9 }))).toHaveLength(1)
  })
  it('fatiga', () => {
    const l = explainRecommendation(input({ rec: { fatigue: true } }))
    expect(l).toHaveLength(2)
    expect(l[1]).toContain('fatiga')
  })
  it('sin fecha base no inventa paréntesis', () => expect(first({ rec: { basedOn: null } })).not.toContain('('))
})
