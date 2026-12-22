import { describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { seedSchema } from '../../data/schemas'
import { seedToData } from '../../data/seedImport'
import { comparableKg, formatLoad } from '../load'
import { formatSet, lastExposure, removeSessionItem, rirCoverage, sessionProgress, sessionStats, summaryText } from '../session'
import { mesocycleWeek } from '../periodization'
import type { Exercise, SessionItem, SetEntry } from '../types'
import { volumeByMuscle } from '../volume'
import { weekStart } from '../dates'

const data = seedToData(seedSchema.parse(fixture), 0)
const ex = new Map(data.exercises.map((e) => [e.id, e]))
const E = (id: string) => ex.get(id)!

describe('carga', () => {
  it('per_side con barra muestra el total', () => {
    expect(formatLoad(E('bench_flat_barbell'), 25, 4.2)).toBe('25 por lado → 70 kg')
    expect(formatLoad(E('leg_press_45'), 50, 4.2)).toBe('50 por lado')
    expect(formatLoad(E('lateral_raise_db'), 12.5, 4.2)).toBe('12,5 por mano')
    expect(formatLoad(E('leg_curl_seated'), 15, 4.2)).toBe('15 ladr. (≈63 kg)')
    expect(comparableKg(E('rdl_barbell'), 0, 4.2)).toBe(20) // barra sola
  })
})

describe('sesión', () => {
  it('última exposición: la más reciente antes de la fecha', () => {
    const last = lastExposure(data.sessions, 'incline_db_press', '2026-11-04')
    expect(last?.date).toBe('2026-10-29')
    expect(lastExposure(data.sessions, 'incline_db_press', '2026-11-09')?.date).toBe('2026-11-05')
    expect(lastExposure(data.sessions, 'ohp_barbell', '2026-11-09')).toBeNull()
  })

  it('formatea series', () => {
    expect(formatSet({ id: 'x', type: 'W', weight: 30, reps: 10, flag: 'rp', repsBeforePause: 8 })).toBe('30×10 rp(8)')
    expect(formatSet({ id: 'x', type: 'W', weight: 22.5, reps: 4, flag: 'drop' })).toBe('22,5×4 drop')
    expect(formatSet({ id: 'x', type: 'A', weight: 10, reps: null })).toBe('A 10×—')
  })

  it('semana del mesociclo', () => {
    const meso = data.mesocycles[0]!
    expect(mesocycleWeek(meso, '2026-10-19')).toEqual({ week: 1, total: 6, isDeload: false })
    expect(mesocycleWeek(meso, '2026-11-09')).toEqual({ week: 4, total: 6, isDeload: false })
    expect(mesocycleWeek(meso, '2026-11-23')).toEqual({ week: 6, total: 6, isDeload: true })
    expect(mesocycleWeek(meso, '2026-11-30')).toBeNull()
  })

  it('resumen de texto y estadísticas', () => {
    const s = data.sessions.find((x) => x.date === '2026-10-22')!
    const plan = data.planDays.find((p) => p.id === s.planDayId)
    const text = summaryText(s, plan, ex)
    expect(text.split('\n')[0]).toBe('Jueves: Full body — 22/10')
    expect(text).toContain('Peso muerto rumano (barra) (por lado): 30×10, 30×10, 30×10 rp(8)')
    expect(text).not.toContain('Vuelos laterales') // sin series registradas
    expect(sessionStats(s, plan)).toMatchObject({ plannedSets: 25, exercisesPlanned: 8 })
  })
})

describe('volumen (§7)', () => {
  it('semana del 2/11: pecho = 6.5 series', () => {
    const week = data.sessions.filter((s) => weekStart(s.date) === '2026-11-02')
    const exMap = new Map<string, Exercise>(ex)
    const items = week.flatMap((s) => s.items)
    const v = volumeByMuscle(items, exMap)
    expect(v.chest?.total).toBe(6.5)
    expect(v.chest?.from).toEqual([
      { exerciseId: 'bench_flat_barbell', sets: 3, role: 'primary' },
      { exerciseId: 'incline_db_press', sets: 3.5, role: 'primary' },
    ])
  })
})

describe('removeSessionItem (D-131)', () => {
  const s = (items: object[], extra: object = {}) => ({ id: 's', date: '2026-11-12', planDayId: 'p', mesocycleId: null, status: 'in_progress', startedAt: 1, finishedAt: null, exerciseIds: [], source: 'app', items, ...extra }) as never as import('../types').Session
  const sets = [{ id: 'a', type: 'W', weight: 10, reps: 8 }]
  it('saca un ejercicio sin series y deja el resto en su orden', () => {
    const next = removeSessionItem(s([{ exerciseId: 'a', sets: [] }, { exerciseId: 'b', sets: [] }, { exerciseId: 'c', sets }]), 1)!
    expect(next.items.map((i) => i.exerciseId)).toEqual(['a', 'c'])
    expect(next.exerciseIds).toEqual(['a', 'c'])
  })
  it('no saca uno con series, ni uno que no existe', () => {
    expect(removeSessionItem(s([{ exerciseId: 'a', sets }]), 0)).toBeNull()
    expect(removeSessionItem(s([{ exerciseId: 'a', sets: [] }]), 3)).toBeNull()
  })
  it('un ejercicio repetido: saca solo esa fila y conserva el id y sus extras', () => {
    const next = removeSessionItem(s([{ exerciseId: 'a', sets }, { exerciseId: 'a', sets: [] }], { extras: { a: 3 } }), 1)!
    expect(next.items).toHaveLength(1)
    expect(next.exerciseIds).toEqual(['a'])
    expect(next.extras).toEqual({ a: 3 })
  })
  it('limpia los extras del ejercicio que ya no está, y el campo si queda vacío', () => {
    expect(removeSessionItem(s([{ exerciseId: 'a', sets: [] }, { exerciseId: 'x', sets: [] }], { extras: { x: 3, y: 2 } }), 1)!.extras).toEqual({ y: 2 })
    expect(removeSessionItem(s([{ exerciseId: 'x', sets: [] }], { extras: { x: 3 } }), 0)!.extras).toBeUndefined()
  })
  it('una superserie que queda con uno solo se deshace', () => {
    const next = removeSessionItem(s([{ exerciseId: 'a', sets: [], group: 'g' }, { exerciseId: 'b', sets: [], group: 'g' }, { exerciseId: 'c', sets: [] }]), 0)!
    expect(next.items.every((i) => i.group == null)).toBe(true)
    const three = removeSessionItem(s([{ exerciseId: 'a', sets: [], group: 'g' }, { exerciseId: 'b', sets: [], group: 'g' }, { exerciseId: 'c', sets: [], group: 'g' }]), 0)!
    expect(three.items.map((i) => i.group)).toEqual(['g', 'g'])
  })
  it('no cambia la sesión original', () => {
    const orig = s([{ exerciseId: 'a', sets: [] }])
    removeSessionItem(orig, 0)
    expect(orig.items).toHaveLength(1)
  })
})

describe('avance de la sesión', () => {
  const plan = { id: 'p', weekday: 4, name: 'Día', items: [
    { exerciseId: 'a', sets: 3, alt: [] },
    { exerciseId: 'b', sets: 2, alt: [] },
    { exerciseId: 'c', sets: 3, alt: [] },
  ] }
  const w = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, type: 'W' as const, weight: 10, reps: 8 }))
  const base = { id: 's', date: '2026-11-12', planDayId: 'p', mesocycleId: null, status: 'in_progress', startedAt: 1, finishedAt: null, exerciseIds: ['a', 'b', 'c'], source: 'app' }
  const session = (items: object[], extra: object = {}) => ({ ...base, ...extra, items }) as never

  it('cuenta series efectivas y marca el ejercicio actual', () => {
    const pr = sessionProgress(session([{ exerciseId: 'a', sets: w(3) }, { exerciseId: 'b', sets: w(1) }, { exerciseId: 'c', sets: [] }]), plan as never)
    expect(pr.items.map((i) => i.complete)).toEqual([true, false, false])
    expect(pr.doneSets).toBe(4)
    expect(pr.totalSets).toBe(8)
    expect(pr.currentIndex).toBe(1)
  })
  it('un ejercicio sumado hoy (extras) cuenta con sus series propuestas, sin pisar al del plan', () => {
    const pr = sessionProgress(session([{ exerciseId: 'a', sets: w(3) }, { exerciseId: 'b', sets: w(2) }, { exerciseId: 'c', sets: w(3) }, { exerciseId: 'x', sets: w(1) }], { extras: { x: 3, a: 9 } }), plan as never)
    expect(pr.items.map((i) => i.target)).toEqual([3, 2, 3, 3]) // 'a' sigue con las del plan, no con las del extra
    expect(pr.items.map((i) => i.complete)).toEqual([true, true, true, false])
    expect(pr.currentIndex).toBe(3)
    expect(pr.totalSets).toBe(3 + 2 + 3 + 3)
    const st = sessionStats(session([{ exerciseId: 'x', sets: w(2) }], { extras: { x: 3 } }), plan as never)
    expect(st.exercisesDone).toBe(1)
    expect(st.plannedSets).toBe(sessionStats(session([]), plan as never).plannedSets + 3)
  })
  it('una sesión extra solo cuenta los ejercicios elegidos, no todo el día del plan', () => {
    const items = [{ exerciseId: 'b', sets: w(2) }]
    const normal = sessionProgress(session(items), plan as never)
    const extra = sessionProgress(session(items, { extra: true }), plan as never)
    expect(normal.totalSets).toBe(2)
    expect(extra.totalSets).toBe(2)
    const st = sessionStats(session(items, { extra: true }), plan as never)
    expect(st.plannedSets).toBe(2)
    expect(st.exercisesPlanned).toBe(1)
    expect(st.exercisesDone).toBe(1)
    expect(sessionStats(session(items), plan as never).plannedSets).toBe(8)
  })
  it('las aproximaciones no cuentan y los salteados no son "el actual"', () => {
    const pr = sessionProgress(session([
      { exerciseId: 'a', sets: [{ id: 'x', type: 'A', weight: 5, reps: 10 }], skipped: true },
      { exerciseId: 'b', sets: w(2) },
      { exerciseId: 'c', sets: [] },
    ]), plan as never)
    expect(pr.items[0]!.done).toBe(0)
    expect(pr.currentIndex).toBe(2)
  })
  it('sin nada pendiente no hay actual; el deload reduce las series; una alternativa usa la meta del original', () => {
    expect(sessionProgress(session([{ exerciseId: 'a', sets: w(3) }, { exerciseId: 'b', sets: w(2) }, { exerciseId: 'c', sets: w(3) }]), plan as never).currentIndex).toBeNull()
    const dl = sessionProgress(session([{ exerciseId: 'a', sets: w(2) }], { deload: true }), plan as never)
    expect(dl.items[0]!.target).toBeLessThan(3)
    const swapped = sessionProgress(session([{ exerciseId: 'a2', swappedFrom: 'a', sets: w(1) }]), plan as never)
    expect(swapped.items[0]!.target).toBe(3)
  })
})

describe('cobertura del RIR en la sesión (D-79)', () => {
  const W = (rir?: number, extra: Partial<SetEntry> = {}): SetEntry => ({ id: `r${Math.random()}`, type: 'W', weight: 20, reps: 10, ...(rir != null ? { rir } : {}), ...extra })
  const A = (rir?: number): SetEntry => W(rir, { type: 'A' })
  const item = (exerciseId: string, sets: SetEntry[], extra: Partial<SessionItem> = {}): SessionItem => ({ exerciseId, sets, ...extra })
  const cov = (items: SessionItem[], exercises?: Map<string, Exercise>) => rirCoverage({ items }, exercises)

  it('cuenta los ejercicios trabajados y los que tienen RIR en alguna serie efectiva', () => {
    expect(cov([item('a', [W(2), W()]), item('b', [W(), W()]), item('c', [W(0)])])).toEqual({ withRir: 2, total: 3 })
    expect(cov([])).toEqual({ withRir: 0, total: 0 })
  })
  it('el RIR 0 cuenta como cargado (no es "sin dato")', () => {
    expect(cov([item('a', [W(0)])])).toEqual({ withRir: 1, total: 1 })
  })
  it('las aproximaciones no cuentan, ni como trabajo ni como RIR', () => {
    expect(cov([item('a', [A(2), W()])])).toEqual({ withRir: 0, total: 1 }) // el RIR de la aproximación no vale
    expect(cov([item('a', [A(), A()])])).toEqual({ withRir: 0, total: 0 }) // solo aproximaciones: no se trabajó
  })
  it('sin salteados ni ejercicios vacíos, y el cardio no se cuenta', () => {
    expect(cov([item('a', [W(1)], { skipped: true }), item('b', [])])).toEqual({ withRir: 0, total: 0 })
    expect(cov([item('c', [W(undefined, { minutes: 20 })])])).toEqual({ withRir: 0, total: 0 }) // series en minutos
    const ex = new Map([['stair', { unit: 'minutes' } as Exercise]])
    expect(cov([item('stair', [W()]), item('a', [W(1)])], ex)).toEqual({ withRir: 1, total: 1 })
  })
})
