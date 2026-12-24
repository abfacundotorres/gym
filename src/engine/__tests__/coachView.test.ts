import { describe, expect, it } from 'vitest'
import { normalizeCode, prettyCode, validCode } from '../../coach/code'
import { trends, weeklySessions } from '../coachView'
import { starterExercises } from '../onboarding'
import type { Session } from '../types'

const s = (date: string, weight: number, over: Partial<Session> = {}): Session => ({ id: date, date, planDayId: 'x', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app', exerciseIds: ['pec_deck'], items: [{ exerciseId: 'pec_deck', sets: [{ id: 'a', type: 'W', weight, reps: 10 }] }], ...over })

describe('vista del entrenador', () => {
  it('cuenta por semana de lunes a domingo, terminando en la actual', () => {
    expect(weeklySessions([s('2026-11-09', 1), s('2026-11-08', 1), s('2026-11-02', 1), s('2026-01-01', 1)], '2026-11-12', 3)).toEqual([
      { monday: '2026-10-26', n: 0 }, { monday: '2026-11-02', n: 2 }, { monday: '2026-11-09', n: 1 },
    ])
  })
  it('compara la primera contra la última, sin deload ni ejercicios con un solo dato', () => {
    const list = [s('2026-11-09', 50), s('2026-10-01', 40), s('2026-11-10', 20, { deload: true })]
    expect(trends(list, starterExercises('gym'), ['pec_deck', 'pec_deck', 'fly_db'])).toMatchObject([{ pct: 25, n: 2 }])
    expect(trends(list.slice(0, 1), starterExercises('gym'), ['pec_deck'])).toEqual([])
  })
})
describe('códigos', () => {
  it('se leen como los peguen', () => {
    for (const t of ['A2345678 9BC', 'a23-4567-89bc', ' https://x.test/gym/#/unirme/A23456789BC ']) expect(normalizeCode(t)).toBe('A23456789BC')
    expect(prettyCode('A23456789BC')).toBe('A23-4567-89BC')
    expect(['A23456789BC', 'E23456789BC', 'X23456789BC', 'A2345678901', 'A2345'].map(validCode)).toEqual([true, true, false, false, false])
  })
})
