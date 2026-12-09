import { describe, expect, it } from 'vitest'
import { COMPOUND_REPS, ISOLATION_REPS, repRangeSuggestion } from '../repGuide'

const compound = (range: [number, number]) => ({ secondary: ['triceps'], cardio: false, range }) as never
const isolation = (range: [number, number]) => ({ secondary: [], cardio: false, range }) as never

describe('rango de reps según el tipo de ejercicio (D-105)', () => {
  it('un compuesto con el rango entero por encima de 12 sugiere 6 a 10', () => {
    expect(repRangeSuggestion(compound([13, 20]))).toEqual(COMPOUND_REPS)
    expect(repRangeSuggestion(compound([15, 15]))).toEqual([6, 10])
  })
  it('en el límite (mínimo 12) no avisa, ni con rangos habituales', () => {
    expect(repRangeSuggestion(compound([12, 15]))).toBeNull()
    expect(repRangeSuggestion(compound([6, 10]))).toBeNull()
    expect(repRangeSuggestion(compound([8, 12]))).toBeNull()
    expect(repRangeSuggestion(compound([3, 6]))).toBeNull() // fuerza: no se aconseja subir
  })
  it('un aislado con el máximo por debajo de 8 sugiere 10 a 20', () => {
    expect(repRangeSuggestion(isolation([4, 7]))).toEqual(ISOLATION_REPS)
  })
  it('en el límite (máximo 8) no avisa, ni con rangos habituales', () => {
    expect(repRangeSuggestion(isolation([6, 8]))).toBeNull()
    expect(repRangeSuggestion(isolation([10, 20]))).toBeNull()
    expect(repRangeSuggestion(isolation([12, 25]))).toBeNull()
  })
  it('el cardio no tiene rango de reps', () => {
    expect(repRangeSuggestion({ secondary: [], cardio: true, range: [5, 7] } as never)).toBeNull()
    expect(repRangeSuggestion({ secondary: ['quads'], cardio: true, range: [20, 30] } as never)).toBeNull()
  })
  it('cada aislado tratado como compuesto, o al revés, cambia la respuesta (tipo según músculos secundarios)', () => {
    expect(repRangeSuggestion(isolation([13, 20]))).toBeNull()
    expect(repRangeSuggestion(compound([4, 7]))).toBeNull()
  })
})
