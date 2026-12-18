import { describe, expect, it } from 'vitest'
import { makeupBase, MAKEUP_DAYS, pendingExercises } from '../makeup'
import type { PlanDay, Session } from '../types'

const plan: PlanDay = {
  id: 'jue', name: 'Jueves', weekday: 4,
  items: [
    { exerciseId: 'a', sets: 3, alt: [] },
    { exerciseId: 'b', sets: 3, alt: [] },
    { exerciseId: 'c', sets: 2, alt: [] },
    { exerciseId: 'o', sets: 2, alt: [], optional: true },
  ],
}
const w = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, type: 'W' as const, weight: 10, reps: 8 }))
let n = 0
const session = (items: object[], extra: object = {}): Session =>
  ({ id: `s${n++}`, date: '2026-12-17', planDayId: 'jue', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app', exerciseIds: [], items, ...extra }) as unknown as Session

describe('pendingExercises', () => {
  it('salteado, sin series o con menos de las planificadas; no cuenta los opcionales', () => {
    const s = session([
      { exerciseId: 'a', sets: w(3) },
      { exerciseId: 'b', sets: w(2) },
      { exerciseId: 'c', sets: [], skipped: true },
      { exerciseId: 'o', sets: [] },
    ])
    expect(pendingExercises(s, plan)).toEqual(['b', 'c'])
  })
  it('un ejercicio que ni apareció en la sesión está pendiente', () => {
    expect(pendingExercises(session([{ exerciseId: 'a', sets: w(3) }]), plan)).toEqual(['b', 'c'])
  })
  it('una variante elegida en su lugar cuenta como el original, y las aproximaciones no suman', () => {
    const s = session([
      { exerciseId: 'a2', swappedFrom: 'a', sets: w(3) },
      { exerciseId: 'b', sets: [...w(2), { id: 'x', type: 'A', weight: 5, reps: 5 }] },
      { exerciseId: 'c', sets: w(2) },
    ])
    expect(pendingExercises(s, plan)).toEqual(['b'])
  })
  it('con deload se planifican menos series y alcanza con hacer esas', () => {
    const s = session([{ exerciseId: 'a', sets: w(2) }, { exerciseId: 'b', sets: w(2) }, { exerciseId: 'c', sets: w(2) }], { deload: true })
    expect(pendingExercises(s, plan)).toEqual([]) // 3 → 2 en deload
    expect(pendingExercises(session([{ exerciseId: 'a', sets: w(1) }, { exerciseId: 'b', sets: w(2) }, { exerciseId: 'c', sets: w(2) }], { deload: true }), plan)).toEqual(['a'])
  })
  it('todo hecho: nada pendiente', () => {
    expect(pendingExercises(session([{ exerciseId: 'a', sets: w(3) }, { exerciseId: 'b', sets: w(3) }, { exerciseId: 'c', sets: w(2) }]), plan)).toEqual([])
  })
})

describe('makeupBase', () => {
  const pend = (date: string, extra: object = {}) => session([{ exerciseId: 'a', sets: w(3) }], { date, ...extra })
  it('parte de la última sesión del plan terminada que dejó algo', () => {
    const b = makeupBase([pend('2026-12-17')], [plan], '2026-12-18')!
    expect(b).toMatchObject({ planDayId: 'jue', date: '2026-12-17', pending: ['b', 'c'] })
  })
  it('es la más reciente: si esa quedó completa no ofrece una anterior', () => {
    const full = session([{ exerciseId: 'a', sets: w(3) }, { exerciseId: 'b', sets: w(3) }, { exerciseId: 'c', sets: w(2) }], { date: '2026-12-17' })
    expect(makeupBase([pend('2026-12-15'), full], [plan], '2026-12-18')).toBeNull()
  })
  it('no mira sesiones extra, sin terminar, de más de 7 días ni de un día que ya no está en el plan', () => {
    expect(makeupBase([pend('2026-12-17', { extra: true })], [plan], '2026-12-18')).toBeNull()
    expect(makeupBase([pend('2026-12-17', { status: 'in_progress' })], [plan], '2026-12-18')).toBeNull()
    expect(makeupBase([pend('2026-12-10')], [plan], '2026-12-18')).toBeNull() // 8 días
    expect(makeupBase([pend('2026-12-11')], [plan], '2026-12-18')).not.toBeNull() // 7 días justos
    expect(MAKEUP_DAYS).toBe(7)
    expect(makeupBase([pend('2026-12-17')], [], '2026-12-18')).toBeNull()
  })
  it('sin sesiones: null', () => {
    expect(makeupBase([], [plan], '2026-12-18')).toBeNull()
  })
})
