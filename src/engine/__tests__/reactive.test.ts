import { describe, expect, it } from 'vitest'
import { deloadSuggestion } from '../periodization'
import { reactiveSignals } from '../reactive'
import type { Exercise, Session, SetEntry } from '../types'

const ex = { id: 'x', unit: 'total', secondary: ['triceps'], cardio: false, range: [8, 12], increment: 2.5 } as unknown as Exercise
const exs = new Map([['x', ex]])
let n = 0
const W = (reps: number, rir?: number, weight = 50): SetEntry => ({ id: `r${n++}`, type: 'W', weight, reps, ...(rir != null ? { rir } : {}) })
/** Sesión `i` (días consecutivos de octubre) con 3 series y opciones. */
const sess = (i: number, o: { reps?: number; rir?: number; target?: number; weight?: number; extra?: Partial<Session> } = {}): Session => ({
  id: `s${i}-${n++}`,
  date: `2026-10-${String(i + 1).padStart(2, '0')}`,
  status: 'finished',
  exerciseIds: ['x'],
  items: [{ exerciseId: 'x', sets: [W(o.reps ?? 10, undefined, o.weight), W(o.reps ?? 10, undefined, o.weight), W(o.reps ?? 10, o.rir, o.weight)] }],
  ...(o.target != null ? { targetRir: o.target } : {}),
  ...(o.extra ?? {}),
}) as unknown as Session
const sig = (ss: Session[]) => reactiveSignals(ss, ['x'], exs, 4.2)
const calm = (k: number) => Array.from({ length: k }, (_, i) => sess(i))

describe('señales de fatiga dentro del bloque (D-111)', () => {
  it('sin señales: nada', () => {
    expect(sig(calm(6))).toEqual([])
  })
  it('con menos de 4 sesiones no dice nada', () => {
    expect(sig([sess(0, { extra: { offDay: true } }), sess(1, { extra: { offDay: true } }), sess(2, { extra: { offDay: true } })])).toEqual([])
  })
  it('effort: 40 % o más de las respuestas terminaron 2+ reservas por debajo de la meta (6 respuestas): 33 % no, 50 % sí', () => {
    const hard = (i: number) => sess(i, { rir: 1, target: 3, weight: 50 + i * 2.5 }) // gap −2 justo
    const ok = (i: number) => sess(i, { rir: 3, target: 3, weight: 50 + i * 2.5 })
    expect(sig([hard(0), hard(1), ok(2), ok(3), ok(4), ok(5)])).not.toContain('effort') // 33 %
    expect(sig([hard(0), hard(1), hard(2), ok(3), ok(4), ok(5)])).toContain('effort') // 50 %
  })
  it('effort: con menos de 6 respuestas no cuenta, y sin meta tampoco', () => {
    expect(sig([sess(0, { rir: 0, target: 3 }), sess(1, { rir: 0, target: 3 }), sess(2, { rir: 0, target: 3 }), sess(3, { rir: 0, target: 3 }), sess(4, { rir: 0, target: 3 })])).not.toContain('effort')
    expect(sig(Array.from({ length: 6 }, (_, i) => sess(i, { rir: 0 })))).not.toContain('effort')
  })
  it('off_days: 2 de las últimas 4 (a duras penas o factor que frena)', () => {
    expect(sig([...calm(4), sess(4, { extra: { offDay: true } }), sess(5, { extra: { factors: ['slept_badly'] } })])).toContain('off_days')
    expect(sig([...calm(4), sess(4, { extra: { offDay: true } }), sess(5)])).not.toContain('off_days')
    expect(sig([sess(0, { extra: { offDay: true } }), sess(1, { extra: { offDay: true } }), ...calm(6).slice(2)])).not.toContain('off_days') // fuera de las últimas 4
    expect(sig([...calm(4), sess(4, { extra: { factors: ['heat'] } }), sess(5, { extra: { factors: ['heat'] } })])).not.toContain('off_days') // el calor no frena
  })
  it('sore: 2 de las últimas 3 con agujetas bastante o mucho; "poco" no cuenta', () => {
    const sore = (i: number, lvl: 1 | 2 | 3) => sess(i, { extra: { soreness: { chest: lvl } } })
    expect(sig([...calm(3), sore(3, 2), sore(4, 3), sess(5)])).toContain('sore')
    expect(sig([...calm(3), sore(3, 1), sore(4, 1), sess(5)])).not.toContain('sore')
    expect(sig([...calm(3), sore(3, 2), sess(4), sess(5)])).not.toContain('sore')
    expect(sig([sore(0, 3), sore(1, 3), ...calm(6).slice(2)])).not.toContain('sore')
  })
  it('reps_drop: en 3 exposiciones al mismo peso las reps bajan seguido (con 3 ejercicios evaluables y 30 %)', () => {
    const e2 = { ...ex, id: 'y' } as Exercise
    const e3 = { ...ex, id: 'z' } as Exercise
    const e4 = { ...ex, id: 'w' } as Exercise
    const map = new Map([['x', ex], ['y', e2], ['z', e3], ['w', e4]])
    const multi = (i: number, reps: Record<string, number>): Session => ({
      id: `m${i}`, date: `2026-10-${String(i + 1).padStart(2, '0')}`, status: 'finished', exerciseIds: Object.keys(reps),
      items: Object.entries(reps).map(([id, r]) => ({ exerciseId: id, sets: [W(r), W(r), W(r)] })),
    }) as unknown as Session
    const ids = ['x', 'y', 'z', 'w']
    // x baja (12,10,8), los otros 3 suben o repiten: 1 de 4 = 25 %
    const low = [multi(0, { x: 12, y: 8, z: 8, w: 8 }), multi(1, { x: 11, y: 9, z: 9, w: 8 }), multi(2, { x: 10, y: 10, z: 10, w: 9 }), multi(3, { x: 9, y: 11, z: 11, w: 10 })]
    expect(reactiveSignals(low, ids, map, 4.2)).not.toContain('reps_drop')
    // x y y bajan: 2 de 4 = 50 %
    const hi = [multi(0, { x: 12, y: 12, z: 8, w: 8 }), multi(1, { x: 11, y: 11, z: 9, w: 8 }), multi(2, { x: 10, y: 10, z: 10, w: 9 }), multi(3, { x: 9, y: 9, z: 11, w: 10 })]
    expect(reactiveSignals(hi, ids, map, 4.2)).toContain('reps_drop')
    // con menos de 3 evaluables no se dice nada
    expect(reactiveSignals(hi, ['x', 'y'], map, 4.2)).not.toContain('reps_drop')
  })
  describe('reps_drop: solo cuenta bajar seguido al mismo peso', () => {
    const ids = ['x', 'y', 'z', 'w']
    const map = new Map(ids.map((id) => [id, { ...ex, id } as Exercise]))
    /** Tres sesiones con series de `reps[id]` y `weight[id]`; las que no se pasan suben (8, 9, 10). */
    const run = (pat: Record<string, number[]>, weights: Record<string, number[]> = {}) => {
      const rise = [8, 9, 10]
      const sessions = [0, 1, 2].map((i) => ({
        id: `d${i}-${n++}`, date: `2026-10-${String(i + 1).padStart(2, '0')}`, status: 'finished', exerciseIds: ids,
        items: ids.map((id) => ({ exerciseId: id, sets: [0, 1, 2].map(() => W((pat[id] ?? rise)[i]!, undefined, (weights[id] ?? [50, 50, 50])[i]!)) })),
      })) as unknown as Session[]
      const filler = { id: `f-${n++}`, date: '2026-10-09', status: 'finished', exerciseIds: ['q'], items: [{ exerciseId: 'q', sets: [W(10)] }] } as unknown as Session
      return reactiveSignals([...sessions, filler], ids, map, 4.2)
    }
    const drop = [12, 10, 8]
    it('bajar seguido en 2 de 4 (50 %) sí; en 1 de 4 (25 %) no', () => {
      expect(run({ x: drop, y: drop })).toContain('reps_drop')
      expect(run({ x: drop })).not.toContain('reps_drop')
    })
    it('quedarse igual o subir en algún paso no cuenta', () => {
      expect(run({ x: [12, 10, 10], y: [12, 10, 10] })).not.toContain('reps_drop')
      expect(run({ x: [12, 12, 8], y: [12, 12, 8] })).not.toContain('reps_drop')
      expect(run({ x: [10, 10, 8], y: [10, 10, 8] })).not.toContain('reps_drop')
    })
    it('si el peso cambió entre exposiciones no se compara', () => {
      expect(run({ x: drop, y: drop }, { x: [50, 55, 60], y: [50, 52.5, 55] })).not.toContain('reps_drop')
    })
    it('con 2 exposiciones solamente no se evalúa', () => {
      const two = [0, 1].map((i) => ({ id: `t${i}-${n++}`, date: `2026-10-${String(i + 1).padStart(2, '0')}`, status: 'finished', exerciseIds: ['x'], items: [{ exerciseId: 'x', sets: [W(12 - i * 2), W(12 - i * 2), W(12 - i * 2)] }] })) as unknown as Session[]
      const filler = [2, 3].map((i) => ({ id: `g${i}-${n++}`, date: `2026-10-0${i + 7}`, status: 'finished', exerciseIds: ['q'], items: [{ exerciseId: 'q', sets: [W(10)] }] })) as unknown as Session[]
      expect(reactiveSignals([...two, ...filler], ['x'], map, 4.2)).toEqual([])
    })
  })
  it('effort: la meta del ejercicio (item) manda sobre la de la sesión, y los salteados no cuentan', () => {
    const mk = (i: number, itemTarget: number | undefined, skipped = false): Session => {
      const base = sess(i, { rir: 0, target: 0, weight: 50 + i * 2.5 })
      return { ...base, items: [{ ...base.items[0]!, ...(itemTarget != null ? { targetRir: itemTarget } : {}), ...(skipped ? { skipped: true } : {}) }] } as Session
    }
    // meta de sesión 0 con RIR 0 = cumplida; la del ejercicio es 3: gap −3 en todas
    expect(sig(Array.from({ length: 6 }, (_, i) => mk(i, 3)))).toContain('effort')
    expect(sig(Array.from({ length: 6 }, (_, i) => mk(i, undefined)))).not.toContain('effort')
    expect(sig(Array.from({ length: 6 }, (_, i) => mk(i, 3, true)))).not.toContain('effort')
  })
  it('ignora deload, vueltas tras pausa y sesiones sin terminar', () => {
    const noise = [10, 11].map((i) => sess(i, { extra: { offDay: true, deload: true } })).concat([12, 13].map((i) => sess(i, { extra: { offDay: true, comebackDays: 20 } })), [14, 15].map((i) => sess(i, { extra: { offDay: true, status: 'in_progress' } })))
    expect(sig([...calm(4), ...noise])).toEqual([])
  })
})

describe('el deload sugerido se adelanta con 2 o más señales (D-111)', () => {
  const run = (ss: Session[]) => deloadSuggestion(['x'], exs, ss, 4.2)
  it('con una sola señal no agrega motivo', () => {
    const ss = [...calm(4), sess(4, { extra: { offDay: true } }), sess(5, { extra: { offDay: true } })]
    expect(run(ss).signals).toEqual(['off_days'])
    expect(run(ss).reasons).not.toContain('accumulated')
  })
  it('con dos señales, sí', () => {
    const ss = [...calm(3), sess(3, { extra: { offDay: true, soreness: { chest: 3 } } }), sess(4, { extra: { offDay: true, soreness: { chest: 2 } } }), sess(5)]
    const r = run(ss)
    expect(r.signals).toEqual(['off_days', 'sore'])
    expect(r.reasons).toContain('accumulated')
  })
})
