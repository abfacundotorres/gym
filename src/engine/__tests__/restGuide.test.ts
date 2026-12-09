import { describe, expect, it } from 'vitest'
import { COMPOUND_REST_MIN, ISOLATION_REST_MIN, REST_MIN_SAMPLES, REST_TOLERANCE, restBelowFloor, restFloor, shortRealRest } from '../restGuide'
import type { SetEntry } from '../types'

const compound = { secondary: ['triceps' as const], cardio: false }
const isolation = { secondary: [], cardio: false }
const cardio = { secondary: [], cardio: true }
let n = 0
const W = (restSec?: number, type: 'W' | 'A' = 'W'): SetEntry => ({ id: `s${n++}`, type, weight: 20, reps: 10, ...(restSec != null ? { restSec } : {}) })

describe('pautas de descanso (D-102)', () => {
  it('constantes', () => expect([COMPOUND_REST_MIN, ISOLATION_REST_MIN, REST_TOLERANCE, REST_MIN_SAMPLES]).toEqual([120, 60, 0.8, 2]))
  it('piso por tipo: compuesto 120, aislado 60, cardio 0', () => {
    expect([restFloor(compound), restFloor(isolation), restFloor(cardio)]).toEqual([120, 60, 0])
  })
  it('el descanso configurado bajo el piso se marca; justo en el piso no; 0 es decisión tuya', () => {
    expect(restBelowFloor(compound, 105)).toBe(true)
    expect(restBelowFloor(compound, 120)).toBe(false)
    expect(restBelowFloor(compound, 0)).toBe(false)
    expect(restBelowFloor(isolation, 45)).toBe(true)
    expect(restBelowFloor(isolation, 60)).toBe(false)
    expect(restBelowFloor(cardio, 30)).toBe(false)
  })
  it('descanso real: avisa si el promedio es menos del 80 % del piso', () => {
    expect(shortRealRest(compound, [W(70), W(80), W(75)])).toBe(75)
    expect(shortRealRest(compound, [W(96), W(96)])).toBeNull() // 96 = 80 % de 120: justo no avisa
    expect(shortRealRest(compound, [W(95), W(95)])).toBe(95)
    expect(shortRealRest(isolation, [W(40), W(45)])).toBe(43)
    expect(shortRealRest(isolation, [W(50), W(50)])).toBeNull()
  })
  it('sin suficientes series medidas, cardio o aproximaciones no dice nada', () => {
    expect(shortRealRest(compound, [W(30)])).toBeNull()
    expect(shortRealRest(compound, [W(30), W()])).toBeNull()
    expect(shortRealRest(cardio, [W(10), W(10)])).toBeNull()
    expect(shortRealRest(compound, [W(10, 'A'), W(10, 'A'), W(50)])).toBeNull() // las aproximaciones no cuentan como muestras
  })
})
