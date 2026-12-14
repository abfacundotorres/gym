import { describe, expect, it } from 'vitest'
import { blockStats, compareBlocks, BLOCK_MIN_SESSIONS } from '../blockCompare'
import type { Session } from '../types'

const ex = { id: 'x', unit: 'total' as const, barKg: undefined, sledKg: undefined }
const ey = { id: 'y', unit: 'total' as const, barKg: undefined, sledKg: undefined }
let n = 0
function s(meso: string | null, date: string, kg: number, extra: Partial<Session> = {}, id = 'x'): Session {
  return {
    id: `s${n++}`, date, status: 'finished', planDayId: 'd', mesocycleId: meso,
    items: [{ exerciseId: id, sets: [{ id: `a${n}`, type: 'W', weight: kg, reps: 5, doneAt: 1 }, { id: `b${n}`, type: 'A', weight: 20, reps: 5, doneAt: 1 }] }],
    ...extra,
  } as unknown as Session
}
const block = (meso: string, start: string, kg: number, id = 'x') => [0, 1, 2].map((i) => s(meso, `${start.slice(0, 8)}${String(10 + i).padStart(2, '0')}`, kg + i, {}, id))

describe('blockStats', () => {
  it('agrupa por bloque, ordena por inicio y cuenta solo series de trabajo', () => {
    const b = blockStats([...block('b', '2026-11-01', 100), ...block('a', '2026-09-01', 90)])
    expect(b.map((x) => x.id)).toEqual(['a', 'b'])
    expect(b[0]).toMatchObject({ start: '2026-09-10', sessions: 3, workSets: 3 })
  })
  it('no cuenta deload, vuelta tras pausa, sin terminar ni sin bloque', () => {
    const list = [s('a', '2026-09-10', 90, { deload: true }), s('a', '2026-09-11', 90, { comebackDays: 20 }), s('a', '2026-09-12', 90, { status: 'in_progress' }), s(null, '2026-09-13', 90), s('a', '2026-09-14', 90)]
    expect(blockStats(list)).toEqual([{ id: 'a', start: '2026-09-14', sessions: 1, workSets: 1 }])
  })
  it('no cuenta ejercicios salteados', () => {
    const sk = s('a', '2026-09-10', 90)
    sk.items[0]!.skipped = true
    expect(blockStats([sk])[0]!.workSets).toBe(0)
  })
})

describe('compareBlocks', () => {
  it('compara los dos últimos bloques por el mejor e1RM y marca mejoró/parejo/bajó', () => {
    const sess = [...block('a', '2026-08-01', 100), ...block('b', '2026-09-01', 100), ...block('c', '2026-10-01', 110)]
    const c = compareBlocks(sess, [ex], 4.2)!
    expect(c.previous.id).toBe('b')
    expect(c.current.id).toBe('c')
    expect(c.exercises).toHaveLength(1)
    expect(c.exercises[0]!.change).toBe('better')
    expect(c.exercises[0]!.after).toBeGreaterThan(c.exercises[0]!.before)
  })
  it('±1 %: parejo adentro, mejoró/bajó afuera', () => {
    const mk = (kg: number) => compareBlocks([...block('a', '2026-09-01', 200), ...block('b', '2026-10-01', kg)], [ex], 4.2)!.exercises[0]!.change
    expect(mk(201)).toBe('same')
    expect(mk(203)).toBe('better')
    expect(mk(197)).toBe('worse')
    expect(mk(199)).toBe('same')
  })
  it('sin dos bloques con suficientes sesiones no hay comparación', () => {
    expect(compareBlocks(block('a', '2026-09-01', 100), [ex], 4.2)).toBeNull()
    const small = [s('b', '2026-10-01', 100), s('b', '2026-10-02', 100)]
    expect(small.length).toBeLessThan(BLOCK_MIN_SESSIONS)
    expect(compareBlocks([...block('a', '2026-09-01', 100), ...small], [ex], 4.2)).toBeNull()
  })
  it('un ejercicio que está solo en un bloque no se compara; ordena de mayor a menor mejora', () => {
    const sess = [...block('a', '2026-09-01', 100), ...block('a', '2026-09-01', 50, 'y'), ...block('b', '2026-10-01', 105), ...block('b', '2026-10-01', 80, 'y')]
    const c = compareBlocks(sess, [ex, ey], 4.2)!
    expect(c.exercises.map((e) => e.exerciseId)).toEqual(['y', 'x'])
    const only = compareBlocks([...block('a', '2026-09-01', 100), ...block('b', '2026-10-01', 100), ...block('b', '2026-10-01', 80, 'y')], [ex, ey], 4.2)!
    expect(only.exercises.map((e) => e.exerciseId)).toEqual(['x'])
  })
  it('cardio (minutos) no se compara', () => {
    const c = compareBlocks([...block('a', '2026-09-01', 100), ...block('b', '2026-10-01', 120)], [{ ...ex, unit: 'minutes' as const }], 4.2)!
    expect(c.exercises).toEqual([])
  })
})
