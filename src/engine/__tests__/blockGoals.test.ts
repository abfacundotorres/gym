import { describe, expect, it } from 'vitest'
import { blockGoal, keyExerciseIds, GOAL_MAX_GAIN } from '../blockGoals'
import type { ExerciseExposure } from '../history'
import type { Exercise } from '../types'

const ex = { id: 'x', unit: 'total' } as Exercise
const meso = { startDate: '2026-10-19', accumulationWeeks: 5 } // ventanas de 6 semanas hacia atrás
let n = 0
/** Una exposición con 1 serie de `reps` reps a `kg`; el e1RM (Epley) es kg·(1+reps/30). */
const at = (date: string, kg: number, reps = 10): ExerciseExposure => ({ date, sessionId: `s${n++}`, item: { exerciseId: 'x', sets: [{ id: `a${n}`, type: 'W', weight: kg, reps }] } })
const e = (kg: number) => kg * (1 + 10 / 30)
/** Dos exposiciones por ventana (mejor y otra). Ventana 1 = 07/09–19/10, 2 = 27/07–07/09, 3 = 15/06–27/07. */
const hist = (w1: number, w2: number, w3?: number): ExerciseExposure[] => [
  at('2026-09-10', w1 - 5), at('2026-10-05', w1),
  at('2026-07-30', w2 - 5), at('2026-08-20', w2),
  ...(w3 != null ? [at('2026-06-20', w3 - 5), at('2026-07-10', w3)] : []),
]
const goal = (h: ExerciseExposure[], week = 3, phase?: 'cut' | 'bulk') => blockGoal(ex, h, 4.2, meso, week, phase)

describe('metas de e1RM por bloque (D-110)', () => {
  it('con dos bloques de datos: la meta es el ritmo del último cambio sobre el mejor e1RM del bloque anterior', () => {
    const g = goal(hist(102, 100))! // +2 %
    expect(g.start).toBeCloseTo(e(102))
    expect(g.pace).toBeCloseTo(0.02)
    expect(g.goal).toBeCloseTo(e(102) * 1.02)
  })
  it('usa la mediana de los cambios con 3 bloques', () => {
    const g = goal(hist(103, 100, 99))! // 99→100 = +1,01 %, 100→103 = +3 %: mediana = promedio de ambos
    expect(g.pace).toBeCloseTo(((100 / 99 - 1) + 0.03) / 2, 3)
  })
  it('tope de +5 % y nunca una meta de bajar', () => {
    expect(goal(hist(120, 100))!.pace).toBe(GOAL_MAX_GAIN)
    const flat = goal(hist(95, 100))!
    expect(flat.pace).toBe(0)
    expect(flat.goal).toBeCloseTo(flat.start)
  })
  it('en cut la meta es mantener', () => {
    expect(goal(hist(105, 100), 3, 'cut')!.pace).toBe(0)
    expect(goal(hist(105, 100), 3, 'bulk')!.pace).toBeCloseTo(0.05)
  })
  it('sin ritmo no hay meta: una sola ventana, o ventanas con menos de 2 exposiciones', () => {
    expect(goal([at('2026-09-10', 90), at('2026-10-05', 100)])).toBeNull()
    expect(goal([at('2026-10-05', 100), at('2026-08-20', 98), at('2026-09-10', 95)])).toBeNull() // la ventana 2 tiene 1
    expect(goal([])).toBeNull()
  })
  it('el camino a la meta es lineal por semana y se frena al llegar a la última de acumulación', () => {
    const h = hist(102, 100)
    const g = (w: number) => goal(h, w)!
    const d = g(5).goal - g(5).start
    expect(g(1).expected).toBeCloseTo(g(1).start + d / 5)
    expect(g(3).expected).toBeCloseTo(g(3).start + (d * 3) / 5)
    expect(g(5).expected).toBeCloseTo(g(5).goal)
    expect(g(6).expected).toBeCloseTo(g(5).goal) // deload: no pasa de la meta
    expect(g(0).expected).toBeCloseTo(g(1).expected)
  })
  it('estado según tu mejor e1RM del bloque contra lo esperado (±1 %)', () => {
    const h = hist(102, 100)
    const base = goal(h, 3)!
    const withBest = (kg: number) => goal([...h, at('2026-11-02', kg)], 3)!
    expect(goal(h, 3)!.status).toBe('unknown')
    expect(goal(h, 3)!.current).toBeNull()
    expect(withBest((base.expected * 1.02) / (4 / 3))!.status).toBe('ahead')
    expect(withBest(base.expected / (4 / 3))!.status).toBe('on')
    expect(withBest((base.expected * 1.005) / (4 / 3))!.status).toBe('on')
    expect(withBest((base.expected * 0.995) / (4 / 3))!.status).toBe('on')
    expect(withBest((base.expected * 0.98) / (4 / 3))!.status).toBe('behind')
    expect(withBest(base.expected / (4 / 3)).current).toBeCloseTo(base.expected)
  })
  it('los ejercicios clave: compuestos con 6 o más exposiciones, los 3 con más', () => {
    const mk = (id: string, secondary: string[], unit = 'total') => [id, { id, secondary, cardio: false, unit }] as const
    const exs = new Map<string, Exercise>([mk('a', ['triceps']), mk('b', ['triceps']), mk('c', ['triceps']), mk('d', ['triceps']), mk('iso', []), mk('few', ['triceps']), mk('six', ['triceps']), mk('run', ['quads'], 'minutes')] as never)
    const counts: Record<string, number> = { a: 10, b: 20, c: 8, d: 7, iso: 30, few: 5, six: 6, run: 40 }
    expect(keyExerciseIds(['a', 'b', 'c', 'd', 'iso', 'few', 'run', 'a'], exs, (id) => counts[id]!)).toEqual(['b', 'a', 'c'])
    expect(keyExerciseIds(['few'], exs, (id) => counts[id]!)).toEqual([])
    expect(keyExerciseIds(['six'], exs, (id) => counts[id]!)).toEqual(['six']) // 6 justo alcanza
  })
})
