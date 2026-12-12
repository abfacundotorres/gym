import { describe, expect, it } from 'vitest'
import { FATIGUE_BUDGET, dayFatigue, fatigueIssues, setCost } from '../fatigue'
import type { Exercise, PlanDay, Session } from '../types'

const ex = (id: string, primary: string[], secondary: string[], cardio = false) => ({ id, name: id, primary, secondary, cardio }) as unknown as Exercise
const E = new Map<string, Exercise>([
  ['iso', ex('iso', ['biceps'], [])],
  ['comp', ex('comp', ['chest'], ['triceps'])],
  ['rdl', ex('rdl', ['hamstrings'], ['glutes', 'lower_back'])],
  ['dl', ex('dl', ['lower_back'], ['glutes'])],
  ['card', ex('card', [], [], true)],
])
const day = (items: [string, number, boolean?][], id = 'd1'): PlanDay => ({
  id, name: 'Jueves', weekday: 4, items: items.map(([exerciseId, sets, optional]) => ({ exerciseId, sets, alt: [], ...(optional ? { optional } : {}) })),
})
const sess = (i: number, planDayId: string, items: { id: string; sets: number; skipped?: boolean; from?: string }[], extra: Partial<Session> = {}): Session =>
  ({
    id: `s${i}`, planDayId, date: `2026-10-${String(10 + i).padStart(2, '0')}`, finishedAt: 1, ...extra,
    items: items.map((x) => ({ exerciseId: x.id, sets: Array.from({ length: x.sets }, (_, k) => ({ id: String(k) })), ...(x.skipped ? { skipped: true } : {}), ...(x.from ? { swappedFrom: x.from } : {}) })),
  }) as unknown as Session

describe('setCost', () => {
  it('aislado 1, compuesto 2, lumbar 3, cardio 0', () => {
    expect(setCost(E.get('iso')!)).toBe(1)
    expect(setCost(E.get('comp')!)).toBe(2)
    expect(setCost(E.get('rdl')!)).toBe(3)
    expect(setCost(E.get('dl')!)).toBe(3)
    expect(setCost(E.get('card')!)).toBe(0)
  })
})

describe('dayFatigue', () => {
  it('suma series por costo y deja afuera opcionales y desconocidos', () => {
    const f = dayFatigue(day([['rdl', 3], ['comp', 4], ['iso', 3, true], ['nope', 5]]), E)
    expect(f.total).toBe(9 + 8)
    expect(f.items.map((i) => i.exerciseId)).toEqual(['rdl', 'comp'])
  })
})

describe('fatigueIssues: presupuesto', () => {
  it('avisa por encima y no en el borde; propone recortar el último', () => {
    // 3x3 + 3x2 + ... = justo el presupuesto
    const at = day([['rdl', 4], ['comp', 6], ['iso', FATIGUE_BUDGET - 12 - 12]])
    expect(dayFatigue(at, E).total).toBe(FATIGUE_BUDGET)
    expect(fatigueIssues([at], E, [])).toEqual([])
    const over = day([['rdl', 4], ['comp', 6], ['iso', FATIGUE_BUDGET - 12 - 12 + 1]])
    expect(fatigueIssues([over], E, [])).toEqual([{ kind: 'over_budget', dayId: 'd1', dayName: 'Jueves', total: FATIGUE_BUDGET + 1, trimExerciseId: 'iso' }])
  })
  it('un día de un solo ejercicio no se avisa', () => {
    expect(fatigueIssues([day([['iso', 60]])], E, [])).toEqual([])
  })
})

describe('fatigueIssues: ejercicios salteados', () => {
  const d = day([['comp', 3], ['iso', 3]])
  const run = (skips: boolean[], extra: (i: number) => Partial<Session> = () => ({})) =>
    skips.map((sk, i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, sk ? { id: 'iso', sets: 0 } : { id: 'iso', sets: 3 }], extra(i)))
  it('la mitad o más de 4+ sesiones', () => {
    expect(fatigueIssues([d], E, run([true, true, false, false]))).toEqual([{ kind: 'often_skipped', dayId: 'd1', dayName: 'Jueves', exerciseId: 'iso', skipped: 2, of: 4 }])
    expect(fatigueIssues([d], E, run([true, false, false, false]))).toEqual([])
  })
  it('con menos de 4 sesiones no hay aviso', () => {
    expect(fatigueIssues([d], E, run([true, true, true]))).toEqual([])
  })
  it('cuenta ejercicio marcado como salteado aunque tenga series', () => {
    const ss = [0, 1, 2, 3].map((i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'iso', sets: 3, skipped: true }]))
    expect(fatigueIssues([d], E, ss)).toHaveLength(1)
  })
  it('ignora deload, sesiones sin terminar y otros días', () => {
    expect(fatigueIssues([d], E, run([true, true, true, true], () => ({ deload: true })))).toEqual([])
    expect(fatigueIssues([d], E, run([true, true, true, true], () => ({ finishedAt: undefined })))).toEqual([])
    expect(fatigueIssues([d], E, run([true, true, true, true]).map((s) => ({ ...s, planDayId: 'otro' })))).toEqual([])
  })
  it('un opcional no cuenta como salteado', () => {
    const opt = day([['comp', 3], ['iso', 3, true]])
    expect(fatigueIssues([opt], E, run([true, true, true, true]))).toEqual([])
  })
  it('una variante cambiada cuenta como hecha', () => {
    const ss = [0, 1, 2, 3].map((i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'rdl', sets: 3, from: 'iso' }]))
    expect(fatigueIssues([d], E, ss)).toEqual([])
  })
  it('mira solo las últimas 6 sesiones', () => {
    // 6 recientes hechas + 4 viejas salteadas: no avisa
    const recent = [4, 5, 6, 7, 8, 9].map((i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'iso', sets: 3 }]))
    const old = [0, 1, 2, 3].map((i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'iso', sets: 0 }]))
    expect(fatigueIssues([d], E, [...old, ...recent])).toEqual([])
  })
  it('una variante cambiada sin series cuenta como salteada', () => {
    const ss = [0, 1, 2, 3].map((i) => sess(i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'rdl', sets: 0, from: 'iso' }]))
    expect(fatigueIssues([d], E, ss)).toHaveLength(1)
  })
  it('la ventana es de 6: una séptima vieja no entra', () => {
    const flags = [true, true, true, false, false, false, false] // índice 0 = la más nueva
    const ss = flags.map((sk, i) => sess(20 - i, 'd1', [{ id: 'comp', sets: 3 }, { id: 'iso', sets: sk ? 0 : 3 }]))
    expect(fatigueIssues([d], E, ss)).toHaveLength(1)
  })
})
