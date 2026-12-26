import { describe, expect, it } from 'vitest'
import { pendingExercises } from '../makeup'
import { newSessionItems, sessionProgress, sessionStats } from '../session'
import { DEFAULT_PACE, paceOf, TIME_OPTIONS, trimToTime } from '../timeCap'
import type { Exercise, Muscle, PlanDay, Session } from '../types'

// Descanso de 75 s + 45 s de serie = 2 minutos por serie a ritmo 1.
const ex = (id: string, primary: Muscle[], secondary: Muscle[] = [], over: Partial<Exercise> = {}) => ({ id, name: id, family: id, primary, secondary, unit: 'total', range: [8, 12], increment: 2.5, restSec: 75, warmup: 'none', archived: false, ...over }) as unknown as Exercise
const EXS = new Map([
  ex('squat', ['quads'], ['glutes']), ex('bench', ['chest'], ['triceps']), ex('row', ['upper_back'], ['biceps']),
  ex('curl', ['biceps']), ex('calf', ['calves']), ex('tri', ['triceps']), ex('bike', [], [], { cardio: true, unit: 'minutes' } as Partial<Exercise>),
].map((e) => [e.id, e]))
const item = (exerciseId: string, sets: number, optional = false) => ({ exerciseId, sets, alt: [], ...(optional ? { optional } : {}) })
const DAY: PlanDay = { id: 'd', name: 'Día', weekday: 1, items: [item('squat', 4), item('bench', 4), item('row', 3), item('curl', 4), item('calf', 3), item('tri', 3), item('bike', 1, true)] } // 21 series = 42 min
const trim = (m: number, today = {}) => trimToTime(DAY, EXS, m, 1, today)

describe('sesión ajustada al tiempo (D-141)', () => {
  it('si entra completa, no toca nada', () => {
    expect(trim(60)).toMatchObject({ changed: false, dropped: [], minutes: 52, fullMinutes: 42, sets: { squat: 4, bike: 1 } })
    expect(trim(52).changed).toBe(false) // justo
    expect(trim(Infinity).changed).toBe(false)
  })
  it('primero salen los opcionales', () => {
    expect(trim(42)).toMatchObject({ changed: true, dropped: ['bike'], minutes: 42, sets: { squat: 4, bench: 4, row: 3, curl: 4, calf: 3, tri: 3 } })
  })
  it('después baja series: del que más tiene, aislados antes', () => {
    expect(trim(40).sets).toEqual({ squat: 4, bench: 4, row: 3, curl: 3, calf: 3, tri: 3 })
    expect(trim(24)).toMatchObject({ dropped: ['bike'], sets: { squat: 2, bench: 2, row: 2, curl: 2, calf: 2, tri: 2 } })
  })
  it('después saca aislados ya cubiertos, después los demás y al final compuestos', () => {
    expect(trim(20).dropped).toEqual(['tri', 'bike'])
    expect(trim(16).dropped).toEqual(['curl', 'tri', 'bike'])
    expect(trim(12)).toMatchObject({ dropped: ['curl', 'calf', 'tri', 'bike'], sets: { squat: 2, bench: 2, row: 2 } })
    expect(trim(8).sets).toEqual({ squat: 2, bench: 2 })
  })
  it('lo que sobra vuelve como series, primero a los compuestos', () => {
    expect(trim(18)).toMatchObject({ dropped: ['curl', 'tri', 'bike'], minutes: 18, sets: { squat: 3, bench: 2, row: 2, calf: 2 } })
  })
  it('la serie que sobra va al compuesto aunque el aislado esté antes en el plan', () => {
    expect(trimToTime({ items: [item('curl', 3), item('squat', 3), item('calf', 3)] }, EXS, 10, 1)).toMatchObject({ dropped: ['calf'], sets: { curl: 2, squat: 3 } })
  })
  it('dos compuestos del mismo músculo: el repetido sale antes que lo que trabaja otro músculo', () => {
    const m = new Map([ex('hack', ['quads'], ['glutes']), ex('press', ['quads'], ['glutes']), ex('ham', ['hamstrings']), ex('ext', ['quads'])].map((e) => [e.id, e]))
    const d = { items: ['hack', 'press', 'ham', 'ext'].map((id) => item(id, 3)) }
    expect(trimToTime(d, m, 12, 1).dropped).toEqual(['ext'])
    expect(trimToTime(d, m, 8, 1).dropped).toEqual(['press', 'ext'])
    expect(trimToTime(d, m, 4, 1).dropped).toEqual(['press', 'ham', 'ext'])
  })
  it('siempre queda uno, aunque no entre', () => {
    expect(trim(1)).toMatchObject({ sets: { squat: 2 }, minutes: 4 })
  })
  it('con más tiempo nunca quedan menos ejercicios, y respeta el límite y el plan', () => {
    let prev = 0
    for (let m = 5; m <= 60; m++) {
      const t = trim(m)
      const n = Object.keys(t.sets).length
      expect(n).toBeGreaterThanOrEqual(prev)
      if (n > 1) expect(t.minutes).toBeLessThanOrEqual(m)
      for (const i of DAY.items) if (t.sets[i.exerciseId] != null) expect(t.sets[i.exerciseId]).toBeLessThanOrEqual(i.sets)
      prev = n
    }
  })
  it('en deload parte de las series del deload', () => {
    expect(trim(60, { deload: true }).fullMinutes).toBeLessThan(30)
    for (const m of TIME_OPTIONS) for (const n of Object.values(trim(m, { deload: true }).sets)) expect(n).toBeLessThanOrEqual(2)
  })
})

describe('ritmo', () => {
  const MIN = 60_000
  const ses = (date: string, gap: number, n = 10): Session => ({ id: date, date, planDayId: 'd', mesocycleId: null, note: '', startedAt: 0, finishedAt: n * gap * MIN, status: 'finished', source: 'app', exerciseIds: ['squat'], items: [{ exerciseId: 'squat', sets: Array.from({ length: n }, (_, i) => ({ id: String(i), type: 'W', weight: 50, reps: 10, doneAt: (i + 1) * gap * MIN })) }] }) as Session
  it('mediana de tus sesiones contra la fórmula; con menos de 3, el valor general', () => {
    expect(paceOf([ses('2026-11-01', 4), ses('2026-11-02', 3)], EXS)).toEqual({ factor: DEFAULT_PACE, measured: false })
    expect(paceOf([ses('2026-11-01', 4), ses('2026-11-02', 3), ses('2026-11-03', 10)], EXS)).toEqual({ factor: 2, measured: true })
  })
  it('no cuenta sesiones cargadas de un tirón ni de pocas series, y mira solo las últimas 8', () => {
    const viejas = ['01', '02', '03', '04', '05', '06', '07', '08', '09'].map((d) => ses(`2026-10-${d}`, 6))
    const nuevas = Array.from({ length: 8 }, (_, i) => ses(`2026-11-0${i + 1}`, 3))
    expect(paceOf([...viejas, ...nuevas], EXS).factor).toBe(1.5)
    expect(paceOf([ses('2026-11-01', 0.1), ses('2026-11-02', 8, 4), ses('2026-11-03', 4), ses('2026-11-04', 4)], EXS).measured).toBe(false)
  })
})

it('el avance y el resumen cuentan lo de hoy, y lo que quedó afuera se ofrece en la sesión extra', () => {
  const t = trim(12)
  const s = { id: 's', date: '2026-11-09', planDayId: 'd', mesocycleId: null, note: '', startedAt: 0, finishedAt: null, status: 'in_progress', source: 'app', exerciseIds: [], timeCap: { minutes: 12, sets: t.sets }, items: newSessionItems(DAY).filter((i) => t.sets[i.exerciseId] != null).map((i) => ({ ...i, sets: [1, 2].map((n) => ({ id: String(n), type: 'W', weight: 50, reps: 10 })) })) } as unknown as Session
  expect(sessionProgress(s, DAY)).toMatchObject({ doneSets: 6, totalSets: 6, currentIndex: null })
  expect(sessionStats(s, DAY)).toMatchObject({ plannedSets: 6, doneSets: 6, exercisesPlanned: 3, exercisesDone: 3 })
  expect(pendingExercises(s, DAY)).toEqual(['curl', 'calf', 'tri'])
})
