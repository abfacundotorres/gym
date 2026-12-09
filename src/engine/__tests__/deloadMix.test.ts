import { describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { seedSchema } from '../../data/schemas'
import { seedToData } from '../../data/seedImport'
import { todaysRecommendation } from '../../features/session/recommendation'
import { DEFAULT_RULES } from '../rules'
import { deloadKind } from '../deloadMix'
import type { Exercise, MuscleFeedback, Muscle, Session, SetEntry } from '../types'

const data = seedToData(seedSchema.parse(fixture), 0)
const press = data.exercises.find((e) => e.id === 'incline_db_press') as Exercise
const K = 4.2
let n = 0
const W = (weight: number, reps: number): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps })
const sess = (date: string, reps: number, feedback?: Partial<Record<Muscle, MuscleFeedback>>): Session => ({
  id: `x-${date}-${n++}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: press.id, sets: [W(25, reps), W(25, reps), W(25, reps)] }], exerciseIds: [press.id], ...(feedback ? { feedback } : {}),
})
const TODAY = '2026-11-16'
// Mejora cada vez: no está estancado.
const progressing = (fb?: Partial<Record<Muscle, MuscleFeedback>>) => [sess('2026-10-19', 7), sess('2026-10-26', 8), sess('2026-11-02', 9), sess('2026-11-09', 10, fb)]

describe('deload por ejercicio (D-100)', () => {
  it('carga fácil o justa y progresando: liviano', () => {
    expect(deloadKind(press, progressing({ chest: { work: 1 } }), TODAY, K)).toBe('light')
    expect(deloadKind(press, progressing({ chest: { work: 2 } }), TODAY, K)).toBe('light')
  })
  it('carga pesada: completo', () => expect(deloadKind(press, progressing({ chest: { work: 3 } }), TODAY, K)).toBe('full'))
  it('sin respuestas de carga: completo (lo de siempre)', () => {
    expect(deloadKind(press, progressing(), TODAY, K)).toBe('full')
    expect(deloadKind(press, progressing({ chest: { pump: 3 } }), TODAY, K)).toBe('full')
    expect(deloadKind(press, [], TODAY, K)).toBe('full')
  })
  it('respuestas viejas (más de 10 días): completo', () => {
    expect(deloadKind(press, progressing({ chest: { work: 1 } }), '2026-12-01', K)).toBe('full')
  })
  it('estancado o en baja: completo aunque la carga sea fácil', () => {
    const flat = [sess('2026-10-19', 10), sess('2026-10-26', 10), sess('2026-11-02', 10), sess('2026-11-09', 10, { chest: { work: 1 } })]
    expect(deloadKind(press, flat, TODAY, K)).toBe('full')
  })
  it('en baja (el e1RM cae dos veces seguidas): completo', () => {
    const down = [sess('2026-10-26', 10), sess('2026-11-02', 9), sess('2026-11-09', 8, { chest: { work: 1 } })]
    expect(deloadKind(press, down, TODAY, K)).toBe('full')
  })
  it('cardio: completo', () => {
    expect(deloadKind({ ...press, cardio: true }, progressing({ chest: { work: 1 } }), TODAY, K)).toBe('full')
  })
})

describe('la sesión de deload con un ejercicio liviano (D-100)', () => {
  const item = { exerciseId: press.id, sets: 3, alt: [] }
  const history = [sess('2026-11-02', 10)] // 3 series de 25 × 10: sin deload, subiría a 27,5
  const mid = [sess('2026-11-02', 8)] // 3 series de 25 × 8: sin deload, mismo peso
  const rec = (extra: Partial<Session> = {}, h = mid) => todaysRecommendation(press, { id: 'hoy', date: '2026-11-16', deload: true, ...extra }, item, h, K)

  it('completo: −10 % de la carga y la mitad de las series', () => {
    const r = rec()
    expect(r.light).toBe(false)
    expect(r.rec.weight).toBe(22.5)
    expect(r.plannedSets).toBe(2)
    expect(r.rec.message).toBe('Deload')
  })
  it('liviano: el mismo peso de la última vez (no el de la subida) y la mitad de las series', () => {
    const r = rec({ lightDeload: [press.id] })
    expect(r.light).toBe(true)
    expect(r.rec).toMatchObject({ status: 'same', weight: 25, message: 'Deload liviano: mismo peso' })
    expect(r.plannedSets).toBe(2)
    // aunque lo último hubiera pedido subir, el liviano no sube
    expect(rec({ lightDeload: [press.id] }, history).rec.weight).toBe(25)
  })
  it('solo los ejercicios de la lista son livianos', () => {
    expect(rec({ lightDeload: ['otro'] }).light).toBe(false)
  })
  it('sin deload, la lista no hace nada', () => {
    const r = todaysRecommendation(press, { id: 'hoy', date: '2026-11-16', lightDeload: [press.id] }, item, history, K)
    expect(r.light).toBe(false)
    expect(r.rec).toMatchObject({ status: 'increase', weight: 27.5 })
  })
  it('con una vuelta tras una pausa manda la reducción de la vuelta', () => {
    const r = rec({ lightDeload: [press.id], comebackDays: 26 })
    expect(r.light).toBe(false)
    expect(r.rec.weight).toBeLessThan(25)
  })
  it('con un modo de deload elegido (más liviano o semana sin pesas) manda ese modo', () => {
    for (const deloadMode of ['light', 'rest'] as const) {
      const r = todaysRecommendation(press, { id: 'hoy', date: '2026-11-16', deload: true, lightDeload: [press.id] }, item, mid, K, { ...DEFAULT_RULES, deloadMode })
      expect(r.light).toBe(false)
      expect(r.rec.weight).toBeLessThan(25)
    }
  })
  it('con dolor la última vez, baja igual', () => {
    const dolor: Session = { ...history[0]!, items: [{ ...history[0]!.items[0]!, pain: 'dolor' }] }
    const r = todaysRecommendation(press, { id: 'hoy', date: '2026-11-16', deload: true, lightDeload: [press.id] }, item, [dolor], K)
    expect(r.rec.weight).toBeLessThan(25)
  })
})
