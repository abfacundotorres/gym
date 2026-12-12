import { describe, expect, it } from 'vitest'
import { addDays } from '../dates'
import { MAX_ACTIONS, reviewKey, weeklyActions, type ReviewInput } from '../weeklyReview'
import type { Exercise, PlanDay, Session } from '../types'

const ex = (id: string, primary: string[], secondary: string[]) => ({ id, name: id, primary, secondary, cardio: false }) as unknown as Exercise
const E = new Map<string, Exercise>([
  ['rdl', ex('rdl', ['hamstrings'], ['lower_back'])],
  ['comp', ex('comp', ['chest'], ['triceps'])],
  ['iso', ex('iso', ['biceps'], [])],
])
const day = (items: [string, number, boolean?][], id = 'd1'): PlanDay => ({ id, name: 'Jueves', weekday: 4, items: items.map(([exerciseId, sets, optional]) => ({ exerciseId, sets, alt: [], ...(optional ? { optional } : {}) })) })
const TODAY = '2026-11-09'
const input = (o: Partial<ReviewInput> = {}): ReviewInput => ({ planDays: [], exercises: E, sessions: [], phase: undefined, bodyweights: [], nutrition: undefined, dismissed: new Set(), ...o })
const skipSessions = (id: string, exId: string) =>
  [0, 1, 2, 3].map((i) => ({ id: `s${i}`, planDayId: id, date: `2026-10-${10 + i}`, status: 'finished', finishedAt: 1, items: [{ exerciseId: exId, sets: [] }] }) as unknown as Session)
const flat = (n: number, kg: number) => Array.from({ length: n }, (_, i) => ({ date: addDays(TODAY, -(n - 1 - i) * 7), kg }))

describe('weeklyActions', () => {
  it('sin nada que mejorar no propone cambios', () => {
    expect(weeklyActions(input({ planDays: [day([['comp', 3], ['iso', 3]])] }))).toEqual([])
  })
  it('ejercicio salteado seguido: pasarlo a opcional', () => {
    const r = weeklyActions(input({ planDays: [day([['comp', 3], ['iso', 3]])], sessions: skipSessions('d1', 'iso') }))
    expect(r).toEqual([{ kind: 'make_optional', key: 'opt:d1:iso', planDayId: 'd1', dayName: 'Jueves', exerciseId: 'iso' }])
  })
  it('día pasado de presupuesto: recortar una serie del último; no baja de 2 y no repite lo ya opcional', () => {
    const heavy = day([['rdl', 4], ['comp', 6], ['iso', 8]]) // 12 + 12 + 8 = 32: dentro del presupuesto
    expect(weeklyActions(input({ planDays: [heavy] }))).toEqual([])
    const big = day([['rdl', 5], ['comp', 7], ['iso', 12]]) // 15+14+12 = 41
    expect(weeklyActions(input({ planDays: [big] }))).toEqual([{ kind: 'trim_sets', key: 'trim:d1:iso', planDayId: 'd1', dayName: 'Jueves', exerciseId: 'iso', from: 12, to: 11 }])
    const minimal = day([['rdl', 12], ['comp', 2], ['iso', 2]]) // 36 + 4 + 2 = 42, último en mínimo
    expect(weeklyActions(input({ planDays: [minimal] }))).toEqual([])
    const skipped = weeklyActions(input({ planDays: [big], sessions: skipSessions('d1', 'iso') }))
    expect(skipped.map((a) => a.kind)).toEqual(['make_optional'])
  })
  it('calorías: según el peso y la fase; con calorías anotadas calcula el valor nuevo', () => {
    const base = { phase: 'bulk' as const, bodyweights: flat(4, 80) }
    const sinKcal = weeklyActions(input(base))
    expect(sinKcal).toEqual([{ kind: 'kcal', key: 'kcal', delta: 250, next: null }])
    const conKcal = weeklyActions(input({ ...base, nutrition: { kcal: 2800, since: addDays(TODAY, -60) } }))
    expect(conKcal).toEqual([{ kind: 'kcal', key: 'kcal', delta: 250, next: 3050 }])
  })
  it('después de ajustar calorías espera: el peso cuenta desde 7 días después', () => {
    expect(weeklyActions(input({ phase: 'bulk', bodyweights: flat(4, 80), nutrition: { kcal: 2800, since: addDays(TODAY, -10) } }))).toEqual([])
  })
  it('sin fase o sin peso no hay acción de calorías; peso dentro del ritmo tampoco', () => {
    expect(weeklyActions(input({ bodyweights: flat(4, 80) }))).toEqual([])
    expect(weeklyActions(input({ phase: 'bulk' }))).toEqual([])
    const rising = [0, 1, 2, 3].map((i) => ({ date: addDays(TODAY, -(3 - i) * 7), kg: 80 + i * 0.25 }))
    expect(weeklyActions(input({ phase: 'bulk', bodyweights: rising }))).toEqual([])
  })
  it('lo ignorado esta semana no vuelve, y se corta en 3 por orden de confianza', () => {
    const big = day([['rdl', 5], ['comp', 7], ['iso', 12]], 'd1')
    const other = day([['comp', 3], ['iso', 3]], 'd2')
    const sessions = [...skipSessions('d2', 'iso')]
    const all = weeklyActions(input({ planDays: [big, other], sessions, phase: 'bulk', bodyweights: flat(4, 80) }))
    expect(all.map((a) => a.kind)).toEqual(['make_optional', 'trim_sets', 'kcal'])
    expect(all).toHaveLength(MAX_ACTIONS)
    const less = weeklyActions(input({ planDays: [big, other], sessions, phase: 'bulk', bodyweights: flat(4, 80), dismissed: new Set(['opt:d2:iso']) }))
    expect(less.map((a) => a.kind)).toEqual(['trim_sets', 'kcal'])
  })
  it('máximo 3 aunque haya más candidatas', () => {
    const days = ['a', 'b', 'c', 'd'].map((id) => day([['comp', 3], ['iso', 3]], id))
    const sessions = ['a', 'b', 'c', 'd'].flatMap((id) => skipSessions(id, 'iso').map((s) => ({ ...s, id: `${id}${s.id}` })))
    expect(weeklyActions(input({ planDays: days, sessions }))).toHaveLength(MAX_ACTIONS)
  })
})

describe('reviewKey', () => {
  it('es por semana (lunes) y por acción', () => {
    expect(reviewKey('2026-11-12', 'kcal')).toBe('review:2026-11-09:kcal')
    expect(reviewKey('2026-11-15', 'kcal')).toBe(reviewKey('2026-11-09', 'kcal'))
    expect(reviewKey('2026-11-16', 'kcal')).not.toBe(reviewKey('2026-11-09', 'kcal'))
  })
})
