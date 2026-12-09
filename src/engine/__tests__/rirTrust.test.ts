import { describe, expect, it } from 'vitest'
import type { ExerciseExposure } from '../history'
import { recommend } from '../progression'
import { reportedEasy, rirLooksOptimistic, TRUST_MIN_PAIRS } from '../rirTrust'
import type { Exercise, SetEntry } from '../types'

const bench = { unit: 'per_side', barKg: 20, increment: 2.5, range: [8, 12] } as Exercise
let n = 0
const S = (reps: number, rir?: number, weight = 25): SetEntry => ({ id: `t${n++}`, type: 'W', weight, reps, ...(rir != null ? { rir } : {}) })
const expo = (i: number, reps: number, rir: number | undefined, target: number | undefined, weight = 25): ExerciseExposure => ({
  date: `2026-10-${String(i + 1).padStart(2, '0')}`,
  sessionId: `s${i}`,
  item: { exerciseId: 'x', sets: [S(reps, undefined, weight), S(reps, undefined, weight), S(reps, rir, weight)] },
  ...(target != null ? { targetRir: target } : {}),
})
/** `k` exposiciones con RIR cargado 3 (meta 1) y reps según la lista. */
const run = (reps: number[], rir = 3, target = 1) => reps.map((r, i) => expo(i, r, rir, target))

describe('cruce del RIR cargado con las repeticiones (D-106)', () => {
  it('"fácil" es 2 o más sobre la meta; sin meta, 3 o más de reserva; sin RIR, nunca', () => {
    expect(reportedEasy(3, 1)).toBe(true)
    expect(reportedEasy(2, 1)).toBe(false)
    expect(reportedEasy(3, undefined)).toBe(true)
    expect(reportedEasy(2, undefined)).toBe(false)
    expect(reportedEasy(undefined, 1)).toBe(false)
  })
  it('RIR alto varias veces sin sumar reps al mismo peso = optimista', () => {
    expect(rirLooksOptimistic(run([8, 8, 8, 8]), 3)).toBe(true)
    expect(rirLooksOptimistic(run([8, 8, 7, 8]), 3)).toBe(true)
  })
  it('si las reps sí subieron después de cada RIR alto, no', () => {
    expect(rirLooksOptimistic(run([8, 9, 10, 11]), 3)).toBe(false)
  })
  it('hace falta evidencia: menos de 3 casos no alcanza', () => {
    expect(TRUST_MIN_PAIRS).toBe(3)
    expect(rirLooksOptimistic(run([8, 8, 8]), 3)).toBe(false) // 2 pares
    expect(rirLooksOptimistic(run([8, 8, 8, 8]), 3)).toBe(true) // 3 pares
  })
  it('el umbral es una parte de los casos: 2 de 3 (≥ 60 %) sí, 1 de 3 no', () => {
    expect(rirLooksOptimistic(run([8, 9, 9, 9]), 3)).toBe(true) // 9→9 y 9→9 no suben: 2 de 3
    expect(rirLooksOptimistic(run([8, 9, 10, 10]), 3)).toBe(false) // solo 1 de 3
  })
  it('el umbral exacto cuenta: 3 de 5 casos (60 %) ya es optimista', () => {
    expect(rirLooksOptimistic(run([8, 8, 9, 9, 10, 10]), 3)).toBe(true) // 8→8, 8→9, 9→9, 9→10, 10→10: no suben 3 de 5
    expect(rirLooksOptimistic(run([8, 8, 9, 10, 10, 11]), 3)).toBe(false) // no suben 2 de 5
  })
  it('un RIR que no era alto no cuenta como caso', () => {
    expect(rirLooksOptimistic(run([8, 8, 8, 8], 2, 1), 3)).toBe(false)
    expect(rirLooksOptimistic(run([8, 8, 8, 8], 3, 3), 3)).toBe(false) // gap 0
  })
  it('subir de peso no es optimismo, y los pares con otro peso se ignoran', () => {
    const h = [expo(0, 8, 3, 1, 25), expo(1, 8, 3, 1, 27.5), expo(2, 8, 3, 1, 30), expo(3, 8, 3, 1, 32.5)]
    expect(rirLooksOptimistic(h, 3)).toBe(false)
  })
  it('solo mira las últimas veces: un pasado optimista viejo no pesa', () => {
    const old = run(Array(12).fill(8))
    const recent = [9, 10, 11, 12, 13, 14, 15].map((r, i) => expo(10 + i, r, 3, 1))
    expect(rirLooksOptimistic([...old, ...recent], 3)).toBe(false)
  })

  describe('en la progresión', () => {
    const hist = (reps: number[], rir: number, target = 1) => run(reps, rir, target)
    it('con RIR optimista, un "fácil" justo en el límite pasa a sumar una rep (con nota)', () => {
      const r = recommend(bench, 3, hist([8, 8, 8, 8, 8], 3), { kgPerBrick: 4.2 })
      expect(r).toMatchObject({ status: 'same', note: 'rir_discount', targets: [9, 9, 9] })
    })
    it('con mucha más reserva que la meta, el descuento de 1 no alcanza para frenarlo', () => {
      const r = recommend(bench, 3, hist([8, 8, 8, 8, 8], 4), { kgPerBrick: 4.2 })
      expect(r).toMatchObject({ note: 'rir_fast', targets: [10, 10, 10] })
    })
    it('sin historial optimista, igual que antes (hasta 2 reps)', () => {
      const r = recommend(bench, 3, hist([8, 9, 10, 11, 11], 3), { kgPerBrick: 4.2 })
      expect(r.note).not.toBe('rir_discount')
    })
    it('sin meta (sin bloque), el descuento pide 4 o más de reserva', () => {
      const h = [8, 8, 8, 8, 8].map((r, i) => expo(i, r, 3, undefined))
      expect(recommend(bench, 3, h, { kgPerBrick: 4.2 })).toMatchObject({ note: 'rir_discount', targets: [9, 9, 9] })
      const h4 = [8, 8, 8, 8, 8].map((r, i) => expo(i, r, i === 4 ? 4 : 3, undefined))
      expect(recommend(bench, 3, h4, { kgPerBrick: 4.2 })).toMatchObject({ note: 'rir_fast' })
    })
    it('el descuento solo aplica cuando el último RIR era "fácil": con uno normal no hay nota', () => {
      const h = [...run([8, 8, 8, 8]), expo(4, 8, 1, 1)]
      expect(recommend(bench, 3, h, { kgPerBrick: 4.2 }).note).toBeUndefined()
    })
    it('no toca lo demás: al tope sin reservas y por pasarse de esfuerzo siguen igual', () => {
      const hold = recommend(bench, 3, hist([8, 8, 8, 8, 8], 0, 3), { kgPerBrick: 4.2 })
      expect(hold.note).not.toBe('rir_discount')
    })
  })
})
