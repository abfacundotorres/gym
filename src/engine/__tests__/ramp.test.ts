import { describe, expect, it } from 'vitest'
import { RAMP_FIRST_WEEK, RAMP_LOOKBACK_DAYS, RAMP_MAX_SETS, RAMP_MIN_SETS, rampDelta, recentFeedback } from '../ramp'
import { sessionSets } from '../comeback'
import type { Exercise, Muscle, MuscleFeedback, Session, SetEntry } from '../types'

let n = 0
const W = (weight: number, reps: number): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps })
const ex = { id: 'e1', primary: ['chest'] as Muscle[], cardio: false } as Pick<Exercise, 'id' | 'primary' | 'cardio'>
const sets = (k: number) => Array.from({ length: k }, () => W(20, 10))
const sess = (date: string, k: number, feedback?: Partial<Record<Muscle, MuscleFeedback>>): Session => ({
  id: `x-${date}-${n++}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: 'e1', sets: sets(k) }], exerciseIds: ['e1'], ...(feedback ? { feedback } : {}),
})
const base = [sess('2026-11-02', 2), sess('2026-11-05', 2, { chest: { pump: 3, work: 2 } })]
const run = (o: Partial<Parameters<typeof rampDelta>[0]> = {}) => rampDelta({ ex, planned: 2, week: 3, sessions: base, today: '2026-11-09', ...o })

describe('rampa de series (D-93)', () => {
  it('constantes', () => expect([RAMP_MAX_SETS, RAMP_MIN_SETS, RAMP_LOOKBACK_DAYS, RAMP_FIRST_WEEK]).toEqual([3, 2, 10, 2]))
  it('suma una serie con buen pump, carga no pesada, sin agujetas y series completas las dos últimas veces', () => expect(run()).toBe(1))
  it('no suma en la primera semana, en deload/vuelta (week null) ni en cardio', () => {
    expect(run({ week: 1 })).toBe(0)
    expect(run({ week: null })).toBe(0)
    expect(run({ ex: { ...ex, cardio: true } })).toBe(0)
  })
  it('no suma con agujetas, a duras penas, carga pesada, pump bajo o ya en el tope', () => {
    expect(run({ sore: 1 })).toBe(0)
    expect(run({ offDay: true })).toBe(0)
    expect(run({ sessions: [base[0]!, sess('2026-11-05', 2, { chest: { pump: 3, work: 3 } })] })).toBe(0)
    expect(run({ sessions: [base[0]!, sess('2026-11-05', 2, { chest: { pump: 1, work: 2 } })] })).toBe(0)
    expect(run({ planned: 3, sessions: [sess('2026-11-02', 3), sess('2026-11-05', 3, { chest: { pump: 3 } })] })).toBe(0)
  })
  it('no suma si no completó las series las dos últimas veces, o sin dos exposiciones', () => {
    expect(run({ sessions: [sess('2026-11-02', 1), base[1]!] })).toBe(0)
    expect(run({ sessions: [base[1]!] })).toBe(0)
  })
  it('sin respuestas no cambia nada, y las viejas (más de 10 días) no valen', () => {
    expect(run({ sessions: [sess('2026-11-02', 2), sess('2026-11-05', 2)] })).toBe(0)
    expect(run({ today: '2026-11-16' })).toBe(0)
  })
  it('saca una serie si la carga fue pesada y hoy hay agujetas o llega a duras penas, nunca bajo el mínimo', () => {
    const heavy = [base[0]!, sess('2026-11-05', 3, { chest: { work: 3 } })]
    expect(run({ planned: 3, sessions: heavy, sore: 2 })).toBe(-1)
    expect(run({ planned: 3, sessions: heavy, offDay: true })).toBe(-1)
    expect(run({ planned: 3, sessions: heavy, sore: 1 })).toBe(0)
    expect(run({ planned: 2, sessions: heavy, sore: 3 })).toBe(0)
  })
  it('recentFeedback toma la sesión más reciente con respuestas: carga más alta, pump más bajo', () => {
    const ss = [sess('2026-11-02', 2, { chest: { work: 1 } }), sess('2026-11-05', 2, { chest: { work: 2, pump: 3 }, delt_front: { work: 3, pump: 1 } })]
    expect(recentFeedback({ primary: ['chest', 'delt_front'] as Muscle[] }, ss, '2026-11-09')).toEqual({ work: 3, pump: 1 })
    expect(recentFeedback(ex, [], '2026-11-09')).toBeNull()
  })
  it('sessionSets aplica el delta antes del deload y la vuelta', () => {
    expect(sessionSets({ setsDelta: { e1: 1 } }, 2, undefined, 'e1')).toBe(3)
    expect(sessionSets({ setsDelta: { e1: -1 } }, 3, undefined, 'e1')).toBe(2)
    expect(sessionSets({ setsDelta: { e1: 1 } }, 2, undefined, 'otro')).toBe(2)
    expect(sessionSets({ setsDelta: { e1: 1 } }, 2)).toBe(2)
    expect(sessionSets({ deload: true, setsDelta: { e1: 1 } }, 3, undefined, 'e1')).toBeLessThanOrEqual(3)
  })
})
