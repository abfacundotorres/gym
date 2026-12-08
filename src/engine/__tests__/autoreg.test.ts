import { describe, expect, it } from 'vitest'
import { AUTOREG_MAX_STEPS, liveSuggestion, type LiveInput } from '../autoreg'
import type { SetEntry } from '../types'

let n = 0
const W = (weight: number | null, reps: number | null, extra: Partial<SetEntry> = {}): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps, ...extra })
const ex = { increment: 2.5, range: [8, 12] as [number, number], cardio: false }
const input = (o: Partial<LiveInput> = {}): LiveInput => ({ ex, done: [W(30, 6)], startWeight: 30, remaining: 2, ...o })

describe('autorregulación en vivo (D-96)', () => {
  it('constante', () => expect(AUTOREG_MAX_STEPS).toBe(2))
  it('una serie por debajo del mínimo ofrece bajar un escalón', () => expect(liveSuggestion(input())).toBe(27.5))
  it('en el mínimo o por encima no ofrece nada', () => {
    expect(liveSuggestion(input({ done: [W(30, 8)] }))).toBeNull()
    expect(liveSuggestion(input({ done: [W(30, 10)] }))).toBeNull()
  })
  it('usa el rango de hoy si hay override', () => {
    expect(liveSuggestion(input({ done: [W(30, 8)], range: [10, 12] }))).toBe(27.5)
  })
  it('mira la última serie de trabajo, no las aproximaciones', () => {
    expect(liveSuggestion(input({ done: [W(30, 6), { id: 'a', type: 'A', weight: 20, reps: 10 }] }))).toBe(27.5)
    expect(liveSuggestion(input({ done: [{ id: 'a', type: 'A', weight: 20, reps: 3 }] }))).toBeNull()
  })
  it('sin series que faltan, cardio, sin datos o con flag no ofrece', () => {
    expect(liveSuggestion(input({ remaining: 0 }))).toBeNull()
    expect(liveSuggestion(input({ ex: { ...ex, cardio: true } }))).toBeNull()
    expect(liveSuggestion(input({ startWeight: null }))).toBeNull()
    expect(liveSuggestion(input({ done: [W(30, null)] }))).toBeNull()
    expect(liveSuggestion(input({ done: [W(null, 5)] }))).toBeNull()
    expect(liveSuggestion(input({ done: [] }))).toBeNull()
    expect(liveSuggestion(input({ done: [W(30, 5, { flag: 'rp' })] }))).toBeNull()
  })
  it('no baja más de 2 escalones desde el peso con el que empezó', () => {
    expect(liveSuggestion(input({ done: [W(27.5, 6)] }))).toBe(25)
    expect(liveSuggestion(input({ done: [W(25, 6)] }))).toBeNull() // 22,5 serían 3 escalones
  })
  it('no ofrece un peso de cero o negativo', () => {
    expect(liveSuggestion(input({ startWeight: 2.5, done: [W(2.5, 3)] }))).toBeNull()
  })
})
