import { describe, expect, it } from 'vitest'
import { RIR_END, RIR_START, rirForExercise, rirGap, rirText, targetRir } from '../effort'
import { recommend } from '../progression'
import type { ExerciseExposure } from '../history'
import type { Exercise, SetEntry } from '../types'

describe('meta de esfuerzo por semana (D-91)', () => {
  const ramp = (a: number) => Array.from({ length: a }, (_, i) => targetRir(i + 1, a))
  it('baja de a poco de 3 a 1 reserva y nunca programa el fallo', () => {
    expect([RIR_START, RIR_END]).toEqual([3, 1])
    expect(ramp(3)).toEqual([3, 2, 1])
    expect(ramp(4)).toEqual([3, 2, 2, 1])
    expect(ramp(5)).toEqual([3, 3, 2, 2, 1])
    expect(ramp(6)).toEqual([3, 3, 2, 2, 1, 1])
    for (const a of [3, 4, 5, 6, 7, 8]) {
      const r = ramp(a) as number[]
      expect(Math.min(...r)).toBeGreaterThanOrEqual(1)
      expect(r.every((x, i) => i === 0 || x <= r[i - 1]!)).toBe(true) // nunca sube dentro del bloque
    }
  })
  it('fuera del bloque (deload, semana 0, decimales) no hay meta', () => {
    expect(targetRir(6, 5)).toBeNull()
    expect(targetRir(0, 5)).toBeNull()
    expect(targetRir(1.5, 5)).toBeNull()
    expect(targetRir(1, 0)).toBeNull()
  })
  it('un bloque de una sola semana pide el final', () => {
    expect(targetRir(1, 1)).toBe(1)
  })
  it('texto y diferencia con la meta', () => {
    expect(rirText(2)).toBe('dejá 2 en reserva')
    expect(rirText(0)).toBe('llegá al fallo')
    expect(rirGap(3, 1)).toBe(2)
    expect(rirGap(0, 3)).toBe(-3)
    expect(rirGap(undefined, 2)).toBeNull()
    expect(rirGap(2, undefined)).toBeNull()
  })
})

describe('la progresión contra la meta de esfuerzo (D-91)', () => {
  const bench = { unit: 'per_side', barKg: 20, increment: 2.5, range: [8, 10] } as Exercise
  let n = 0
  const S = (reps: number, rir?: number): SetEntry => ({ id: `r${n++}`, type: 'W', weight: 25, reps, ...(rir != null ? { rir } : {}) })
  const expo = (sets: SetEntry[], targetRir?: number): ExerciseExposure => ({ date: 'd', sessionId: 'd', item: { exerciseId: 'x', sets }, ...(targetRir != null ? { targetRir } : {}) })
  const rec = (e: ExerciseExposure) => recommend(bench, 3, [e], { kgPerBrick: 4.2 })

  it('cumplir la meta: una rep más, como siempre', () => {
    expect(rec(expo([S(8), S(8), S(8, 2)], 2))).toMatchObject({ status: 'same', targets: [9, 9, 9] })
  })
  it('sobrarte 2 o más reservas por encima de la meta: hasta 2 reps más', () => {
    const r = rec(expo([S(8), S(8), S(8, 3)], 1))
    expect(r).toMatchObject({ note: 'rir_fast', targets: [10, 10, 10] })
  })
  it('con reserva 3 y meta 3 no sobró nada: una rep (antes se tomaba como que sobró)', () => {
    const r = rec(expo([S(8), S(8), S(8, 3)], 3))
    expect(r.note).toBeUndefined()
    expect(r.targets).toEqual([9, 9, 9])
  })
  it('pasarte 2 o más de esfuerzo respecto de la meta: repetí, no sumes reps', () => {
    const r = rec(expo([S(8), S(8), S(8, 1)], 3))
    expect(r).toMatchObject({ status: 'same', note: 'rir_hold', targets: [8, 8, 8] })
    expect(r.message).toMatch(/más cerca del fallo que la meta/)
  })
  it('llegar al tope más cerca del fallo que la meta (primera vez): repetí antes de subir', () => {
    const r = rec(expo([S(10), S(10), S(10, 1)], 3))
    expect(r).toMatchObject({ status: 'same', note: 'rir_defer', weight: 25 })
  })
  it('al tope con la reserva de la meta: sube', () => {
    expect(rec(expo([S(10), S(10), S(10, 2)], 2))).toMatchObject({ status: 'increase', weight: 27.5 })
  })
  it('sin meta (sin bloque) vale el criterio de antes: 3 o más de reserva = sobró', () => {
    expect(rec(expo([S(8), S(8), S(8, 3)]))).toMatchObject({ note: 'rir_fast' })
    expect(rec(expo([S(8), S(8), S(8, 1)])).note).toBeUndefined()
  })
  it('sin RIR cargado no cambia nada, haya meta o no', () => {
    expect(rec(expo([S(8), S(8), S(8)], 3))).toMatchObject({ targets: [9, 9, 9] })
  })
})

describe('meta de RIR según el tipo de ejercicio (D-103)', () => {
  const compound = { secondary: ['triceps'], cardio: false } as never
  const isolation = { secondary: [], cardio: false } as never
  it('compuesto: un punto más de reserva, con tope en el inicio del bloque', () => {
    expect(rirForExercise(2, compound)).toBe(3)
    expect(rirForExercise(1, compound)).toBe(2)
    expect(rirForExercise(RIR_START, compound)).toBe(RIR_START)
  })
  it('aislado: un punto menos, nunca por debajo del final del bloque (no programa el fallo)', () => {
    expect(rirForExercise(3, isolation)).toBe(2)
    expect(rirForExercise(2, isolation)).toBe(1)
    expect(rirForExercise(RIR_END, isolation)).toBe(RIR_END)
  })
  it('el cardio queda con la meta base', () => {
    expect(rirForExercise(2, { secondary: [], cardio: true } as never)).toBe(2)
  })
})
