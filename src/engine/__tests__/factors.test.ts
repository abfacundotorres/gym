import { describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { seedSchema } from '../../data/schemas'
import { seedToData } from '../../data/seedImport'
import { todaysRecommendation } from '../../features/session/recommendation'
import { FACTORS, FACTOR_HINT, FACTOR_LABEL, factorEffect, factorsText, type Factor } from '../factors'
import type { Exercise, PlanItem, Session, SetEntry } from '../types'

const data = seedToData(seedSchema.parse(fixture), 0)
const bench = data.exercises.find((e) => e.id === 'incline_db_press') as Exercise
const K = 4.2
let n = 0
const W = (weight: number, reps: number): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps })
const history: Session[] = [{
  id: 'h', date: '2026-11-02', planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: bench.id, sets: [W(25, 10), W(25, 10), W(25, 10)] }], exerciseIds: [bench.id],
}]
const item: PlanItem = { exerciseId: bench.id, sets: 3, alt: [] }
const rec = (factors?: Factor[]) => todaysRecommendation(bench, { id: 'hoy', date: '2026-11-09', ...(factors ? { factors } : {}) }, item, history, K)

describe('factores del día (D-95)', () => {
  it('cada factor tiene nombre y explicación', () => {
    for (const f of FACTORS) { expect(FACTOR_LABEL[f]).toBeTruthy(); expect(FACTOR_HINT[f]).toBeTruthy() }
  })
  it('efecto por factor: calor solo avisa; enfermo saca una serie; el resto no sube carga', () => {
    expect(factorEffect()).toEqual({ hold: false, fewer: false, heat: false })
    expect(factorEffect(['heat'])).toEqual({ hold: false, fewer: false, heat: true })
    for (const f of ['slept_badly', 'stress', 'underfed', 'alcohol'] as const) expect(factorEffect([f])).toEqual({ hold: true, fewer: false, heat: false })
    expect(factorEffect(['sick'])).toEqual({ hold: true, fewer: true, heat: false })
    expect(factorEffect(['heat', 'stress'])).toEqual({ hold: true, fewer: false, heat: true })
  })
  it('texto de la lista, en el orden fijo', () => expect(factorsText(['stress', 'slept_badly'])).toBe('dormí mal, estrés o mal día'))

  it('sin factores, sube', () => expect(rec().rec).toMatchObject({ status: 'increase', weight: 27.5 }))
  it('dormí mal: mismo peso y mismas reps, mismas series', () => {
    const r = rec(['slept_badly'])
    expect(r.rec).toMatchObject({ status: 'same', weight: 25, held: true, message: 'Hoy mantené el peso: dormí mal' })
    expect(r.holdReason).toBe('factor')
    expect(r.fewer).toBe(false)
    expect(r.heat).toBe(false)
  })
  it('enfermo: mismo peso y una serie menos', () => {
    const r = rec(['sick'])
    expect(r.rec).toMatchObject({ weight: 25, held: true })
    expect(r.fewer).toBe(true)
  })
  it('calor: sube igual (mismas cargas) y se avisa del descanso', () => {
    const r = rec(['heat'])
    expect(r.rec).toMatchObject({ status: 'increase', weight: 27.5 })
    expect(r.heat).toBe(true)
    expect(r.lowDay).toBe(false)
  })
  it('en deload o vuelta mandan esos: no se suma nada', () => {
    const r = todaysRecommendation(bench, { id: 'hoy', date: '2026-11-09', deload: true, factors: ['sick', 'heat'] }, item, history, K)
    expect(r.holdReason).toBeNull()
    expect(r.fewer).toBe(false)
    expect(r.heat).toBe(false)
  })
})
