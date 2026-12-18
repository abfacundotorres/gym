import { describe, expect, it } from 'vitest'
import { addDays } from '../dates'
import { adherence, advise, projectE1rm, readChanges, type ExerciseChange } from '../progress'
import type { Session } from '../types'

const TODAY = '2026-11-09' // lunes
const ex = { id: 'x', unit: 'total' as const, barKg: undefined, sledKg: undefined }
const pt = (weeksAgo: number, e1rm: number, dayOffset = 0) => ({ date: addDays(TODAY, -weeksAgo * 7 + dayOffset), e1rm })

describe('adherence con sesiones extra (D-130)', () => {
  it('no cuentan como sesión del plan', () => {
    const s = (i: number, extra: object = {}) => ({ id: `e${i}`, date: '2026-11-03', status: 'finished', ...extra }) as unknown as Session
    expect(adherence([s(1), s(2, { extra: true })], 3, TODAY).done).toBe(1)
  })
})

describe('projectE1rm', () => {
  it('sube parejo: proyecta la recta 4 semanas', () => {
    const p = projectE1rm([6, 5, 4, 3, 2, 1, 0].map((w) => pt(w, 100 + (6 - w) * 1)), TODAY)!
    expect(p.slope).toBeCloseTo(1)
    expect(p.current).toBeCloseTo(106)
    expect(p.projected).toBeCloseTo(110)
    expect(p.trend).toBe('rising')
    expect(p.weeks).toBe(7)
  })
  it('tope de +6 % en la proyección', () => {
    const p = projectE1rm([4, 3, 2, 1, 0].map((w) => pt(w, 100 + (4 - w) * 10)), TODAY)!
    expect(p.projected).toBeCloseTo(p.current * 1.06)
  })
  it('parejo: no proyecta cambio', () => {
    const p = projectE1rm([5, 4, 3, 2, 1, 0].map((w) => pt(w, 100 + (w % 2) * 0.1)), TODAY)!
    expect(p.trend).toBe('flat')
    expect(p.projected).toBe(p.current)
  })
  it('bajando', () => {
    const p = projectE1rm([5, 4, 3, 2, 1, 0].map((w) => pt(w, 100 - (5 - w) * 2)), TODAY)!
    expect(p.trend).toBe('falling')
    expect(p.projected).toBeLessThan(p.current)
  })
  it('una semana con dos mediciones cuenta una vez, la mejor', () => {
    const base = [5, 4, 3, 2, 1, 0].map((w) => pt(w, 100))
    const p = projectE1rm([...base.slice(0, 5), pt(0, 100), pt(0, 90)], TODAY)!
    expect(p.weeks).toBe(6)
    expect(p.slope).toBeCloseTo(0)
  })
  it('una pendiente chica (±0,1 %/sem) es parejo, no sube ni baja', () => {
    expect(projectE1rm([5, 4, 3, 2, 1, 0].map((w) => pt(w, 100 + (5 - w) * 0.1)), TODAY)!.trend).toBe('flat')
    expect(projectE1rm([5, 4, 3, 2, 1, 0].map((w) => pt(w, 100 - (5 - w) * 0.1)), TODAY)!.trend).toBe('flat')
  })
  it('la ventana es de 12 semanas con la de hoy: la 11 ya entra y la 12 no; el futuro no cuenta', () => {
    expect(projectE1rm([12, 4, 3, 2, 1, 0].map((w) => pt(w, 100)), TODAY)!.weeks).toBe(5)
    expect(projectE1rm([11, 4, 3, 2, 1, 0].map((w) => pt(w, 100)), TODAY)!.weeks).toBe(6)
    expect(projectE1rm([5, 4, 3, 2, 1, 0].map((w) => pt(w, 100)).concat([pt(-1, 500)]), TODAY)!.weeks).toBe(6)
  })
  it('sin datos suficientes: pocas semanas, poco tramo o todo viejo', () => {
    expect(projectE1rm([2, 1, 0].map((w) => pt(w, 100)), TODAY)).toBeNull()
    expect(projectE1rm([0, 0.1, 0.2, 0.3].map((w) => pt(w, 100)), TODAY)).toBeNull()
    expect(projectE1rm([20, 19, 18, 17, 16].map((w) => pt(w, 100)), TODAY)).toBeNull()
  })
  it('exactamente 4 semanas con 4 de tramo alcanza', () => {
    expect(projectE1rm([4, 3, 2, 1].map((w) => pt(w, 100)).concat([pt(0, 100)]), TODAY)).not.toBeNull()
    expect(projectE1rm([4, 3, 2, 0].map((w) => pt(w, 100)), TODAY)).not.toBeNull()
  })
})

function session(i: number, date: string, kg: number, extra: Partial<Session> = {}): Session {
  return { id: `s${i}`, date, status: 'finished', planDayId: 'd', items: [{ exerciseId: 'x', sets: [{ id: 'a', type: 'W', weight: kg, reps: 5, doneAt: 1 }] }], ...extra } as unknown as Session
}

describe('readChanges', () => {
  // 4 semanas = 28 días: ventana nueva = [mar 19 oct+..] ver cálculo: end = 16/11, mid = 19/10, start = 21/09
  const mk = (before: number[], after: number[]) => [
    ...before.map((kg, i) => session(i, addDays('2026-09-22', i * 3), kg)),
    ...after.map((kg, i) => session(100 + i, addDays('2026-10-20', i * 3), kg)),
  ]
  it('mejoró, parejo y bajó, con tolerancia de 1 %', () => {
    const r = (b: number[], a: number[]) => readChanges([ex], mk(b, a), 4.2, TODAY)[0]!.change
    expect(r([100, 100], [110, 110])).toBe('better')
    expect(r([100, 100], [100, 100])).toBe('same')
    expect(r([100, 100], [90, 90])).toBe('worse')
  })
  it('cuenta lo de esta semana, incluso días después de hoy', () => {
    const s = [session(1, '2026-09-23', 100), session(2, '2026-09-26', 100), session(3, '2026-11-09', 110), session(4, '2026-11-10', 110)]
    expect(readChanges([ex], s, 4.2, TODAY)[0]!.change).toBe('better')
  })
  it('necesita 2 exposiciones en cada ventana', () => {
    expect(readChanges([ex], mk([100], [110, 110]), 4.2, TODAY)).toEqual([])
    expect(readChanges([ex], mk([100, 100], [110]), 4.2, TODAY)).toEqual([])
  })
  it('ordena de mejor a peor', () => {
    const a = { ...ex, id: 'x' }
    const b = { ...ex, id: 'y' }
    const s = [
      ...mk([100, 100], [90, 90]),
      ...[0, 1].map((i) => ({ ...session(200 + i, addDays('2026-09-22', i * 3), 100), items: [{ exerciseId: 'y', sets: [{ id: 'a', type: 'W', weight: 100, reps: 5, doneAt: 1 }] }] }) as unknown as Session),
      ...[0, 1].map((i) => ({ ...session(300 + i, addDays('2026-10-20', i * 3), 100), items: [{ exerciseId: 'y', sets: [{ id: 'a', type: 'W', weight: 120, reps: 5, doneAt: 1 }] }] }) as unknown as Session),
    ]
    expect(readChanges([a, b], s, 4.2, TODAY).map((c) => c.exerciseId)).toEqual(['y', 'x'])
  })
})

describe('adherence y advise', () => {
  const fin = (d: string, extra: Partial<Session> = {}) => ({ id: d, date: d, status: 'finished', items: [], planDayId: 'd', ...extra }) as unknown as Session
  it('cuenta sesiones terminadas de las últimas 4 semanas, sin deload', () => {
    const s = [fin('2026-10-20'), fin('2026-11-09'), fin('2026-11-12', { deload: true }), fin('2026-10-05'), fin('2026-11-16'), fin('2026-10-19', { status: 'in_progress' })]
    expect(adherence(s, 3, TODAY)).toEqual({ done: 2, planned: 12 })
  })
  const c = (change: ExerciseChange['change']): ExerciseChange => ({ exerciseId: change, before: 1, after: 1, change })
  it('prioridades', () => {
    expect(advise([c('worse'), c('worse')], { done: 6, planned: 12 })).toBe('low_adherence')
    expect(advise([c('worse'), c('worse'), c('better')], { done: 12, planned: 12 })).toBe('worse_many')
    expect(advise([c('worse'), c('better'), c('better'), c('better'), c('same')], { done: 12, planned: 12 })).toBe('mixed')
    expect(advise([c('better'), c('same')], { done: 12, planned: 12 })).toBe('all_better')
    expect(advise([c('better')], { done: 12, planned: 12 })).toBe('few_data')
    expect(advise([c('worse'), c('better')], { done: 12, planned: 12 })).toBe('mixed') // una sola que bajó no alcanza
    expect(advise([c('worse'), c('worse'), c('same'), c('same'), c('same')], { done: 12, planned: 12 })).toBe('worse_many') // 2 de 5 = 40 %
    expect(advise([c('same'), c('same')], { done: 12, planned: 12 })).toBe('mixed')
    expect(advise([c('better'), c('better')], { done: 9, planned: 12 })).toBe('all_better')
    expect(advise([c('better'), c('better')], { done: 7, planned: 10 })).toBe('all_better') // 70 % justo no es poco
  })
})
