import { describe, expect, it } from 'vitest'
import { MAX_SESSION_SETS, MIN_DAY_SETS, MIN_WEEKLY_FOR_SPLIT, distributionIssues, plannedByDay } from '../distribution'
import type { Exercise, Muscle, PlanDay } from '../types'

const E = (id: string, primary: Muscle[], secondary: Muscle[] = [], cardio = false) => ({ id, primary, secondary, cardio }) as unknown as Exercise
const ex = new Map([E('press', ['chest'], ['triceps']), E('row', ['lats']), E('pushdown', ['triceps'], ['chest']), E('fly', ['chest']), E('cinta', [], [], true)].map((e) => [e.id, e]))
const day = (id: string, items: [string, number, boolean?][]): PlanDay => ({ id, name: id, weekday: 1, items: items.map(([exerciseId, sets, optional]) => ({ exerciseId, sets, alt: [], ...(optional ? { optional } : {}) })) })

describe('reparto del plan (D-94)', () => {
  it('constantes', () => expect([MIN_WEEKLY_FOR_SPLIT, MAX_SESSION_SETS, MIN_DAY_SETS]).toEqual([6, 10, 2]))
  it('cuenta primarios y secundarios (0,5), sin cardio ni opcionales', () => {
    const m = plannedByDay([day('a', [['press', 4], ['cinta', 3], ['row', 3, true]])], ex)
    expect(m.get('a')).toEqual({ chest: 4, triceps: 2 })
  })
  it('un músculo con 6 series o más en un solo día pide repartirlo', () => {
    const r = distributionIssues([day('a', [['press', 6]]), day('b', [['row', 3]])], ex)
    expect(r).toEqual([{ kind: 'low_frequency', muscle: 'chest', weekly: 6, days: 1 }])
  })
  it('repartido en 2 días, o con poco volumen, no avisa', () => {
    expect(distributionIssues([day('a', [['press', 3]]), day('b', [['press', 3]])], ex)).toEqual([])
    expect(distributionIssues([day('a', [['press', 5]]), day('b', [['row', 3]])], ex)).toEqual([])
  })
  it('el volumen que viene solo de secundarios no pide repartirse', () => {
    expect(distributionIssues([day('a', [['pushdown', 12]]), day('b', [['row', 3]])], ex).some((i) => i.kind === 'low_frequency' && i.muscle === 'chest')).toBe(false)
  })
  it('un día solo con secundarios, o con 1 serie directa, no cuenta como día entrenado', () => {
    const low = (items: [string, number][]) => distributionIssues([day('a', [['press', 6]]), day('b', items)], ex).some((i) => i.kind === 'low_frequency' && i.muscle === 'chest')
    expect(low([['pushdown', 4]])).toBe(true) // el pecho recibe 2 como secundario
    expect(low([['fly', 1]])).toBe(true) // 1 serie directa
    expect(low([['fly', 2]])).toBe(false)
  })
  it('más de 10 series de un músculo en un día avisa; 10 justas no', () => {
    const issues = distributionIssues([day('a', [['press', 11]]), day('b', [['press', 3]])], ex)
    expect(issues).toContainEqual({ kind: 'heavy_day', muscle: 'chest', dayId: 'a', dayName: 'a', sets: 11 })
    expect(distributionIssues([day('a', [['press', 10]]), day('b', [['press', 3]])], ex).some((i) => i.kind === 'heavy_day')).toBe(false)
  })
  it('con un solo día no se pide repartir', () => expect(distributionIssues([day('a', [['press', 8]])], ex)).toEqual([]))
})
