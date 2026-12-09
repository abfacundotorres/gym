import { describe, expect, it } from 'vitest'
import { blockAdvice, BLOCK_MAX, BLOCK_MIN, type BlockInput } from '../blockLength'

const ok = (n = 8): BlockInput['sessions'] => Array.from({ length: n }, () => ({}))
const base: BlockInput = { current: 5, deloadEarly: false, sessions: ok(), weeksDone: 5, stalledShare: 0, readinessAvg: 4, prs: 4 }
const adv = (o: Partial<BlockInput>) => blockAdvice({ ...base, ...o })

describe('largo adaptativo del próximo bloque (D-107)', () => {
  it('un bloque parejo, completo y con PRs suma una semana', () => {
    expect(adv({})).toEqual({ weeks: 6, reasons: ['smooth'] })
  })
  it('no pasa de 6 ni baja de 4', () => {
    expect(adv({ current: BLOCK_MAX, weeksDone: 6 }).weeks).toBe(BLOCK_MAX)
    expect(adv({ current: BLOCK_MIN, deloadEarly: true }).weeks).toBe(BLOCK_MIN)
  })
  it('deload adelantado: una semana menos', () => {
    expect(adv({ deloadEarly: true })).toEqual({ weeks: 4, reasons: ['early_deload'] })
  })
  it('readiness bajo (2,5 o menos) acorta; 2,6 no', () => {
    expect(adv({ readinessAvg: 2.5 })).toMatchObject({ weeks: 4, reasons: ['low_readiness'] })
    expect(adv({ readinessAvg: 2.6 }).reasons).not.toContain('low_readiness')
  })
  it('estancados: 40 % acorta, 39 % no', () => {
    expect(adv({ stalledShare: 0.4 })).toMatchObject({ weeks: 4, reasons: ['stalled'] })
    expect(adv({ stalledShare: 0.39 }).reasons).not.toContain('stalled')
  })
  it('sesiones a duras penas o con factor que frena: 25 % o más (con datos) acorta', () => {
    const s = (k: number) => [...Array.from({ length: k }, () => ({ offDay: true })), ...ok(8 - k)]
    expect(adv({ sessions: s(2) })).toMatchObject({ weeks: 4, reasons: ['off_days'] })
    expect(adv({ sessions: s(1) }).reasons).not.toContain('off_days')
    expect(adv({ sessions: [...Array.from({ length: 2 }, () => ({ factors: ['slept_badly' as const] })), ...ok(6)] }).reasons).toContain('off_days')
    expect(adv({ sessions: [{ offDay: true }, { offDay: true }, ...ok(2)] }).reasons).not.toContain('off_days') // pocos datos
  })
  it('para alargar hace falta de todo: datos, bloque completo, sin estancados relevantes, PRs y readiness', () => {
    expect(adv({ sessions: ok(5) }).weeks).toBe(5)
    expect(adv({ weeksDone: 4 }).weeks).toBe(5)
    expect(adv({ stalledShare: 0.2 }).weeks).toBe(5)
    expect(adv({ stalledShare: 0.19 }).weeks).toBe(6)
    expect(adv({ prs: 2 }).weeks).toBe(5)
    expect(adv({ prs: 3 }).weeks).toBe(6)
    expect(adv({ readinessAvg: 3.4 }).weeks).toBe(5)
    expect(adv({ readinessAvg: 3.5 }).weeks).toBe(6)
    expect(adv({ readinessAvg: null }).weeks).toBe(6)
    expect(adv({ sessions: [{ offDay: true }, ...ok(7)] }).weeks).toBe(5)
  })
  it('sin señales: mismo largo y sin motivos', () => {
    expect(adv({ prs: 0 })).toEqual({ weeks: 5, reasons: [] })
  })
  it('si hay motivos para acortar, no alarga aunque haya PRs', () => {
    expect(adv({ deloadEarly: true, prs: 10 }).weeks).toBe(4)
  })
  it('varios motivos se listan todos', () => {
    expect(adv({ deloadEarly: true, stalledShare: 0.5 }).reasons).toEqual(['early_deload', 'stalled'])
  })
})
