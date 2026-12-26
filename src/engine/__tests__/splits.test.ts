import { describe, expect, it } from 'vitest'
import { CATALOG } from '../catalog'
import { dayFatigue, FATIGUE_BUDGET } from '../fatigue'
import { GEARS, gearOf, starterExercises, starterPlan } from '../onboarding'
import { MAX_DAYS } from '../planBuilder'
import { buildDay, buildSplit, dayMinutes, DAY_TEMPLATES, defaultWeekdays, GOALS, goalOfPhase, maxSetsFor, rankSplits, splitById, splitReasons, SPLITS, STRENGTH_RANGE, syncDays, withCatalogGaps, zoneFrequency, type Prefs } from '../splits'
import { defaultSettings, type Exercise, type PlanDay } from '../types'

const all = starterExercises('gym')
const input = (over = {}) => ({ weekdays: [1, 2, 3, 4, 5, 6], priority: [], exercises: all, usage: new Map<string, number>(), volumeTarget: defaultSettings().volumeTarget, maxSets: 4, ...over })
const best = (p: Partial<Prefs>) => rankSplits({ goal: 'muscle', days: 4, level: 'trained', short: false, ...p })[0]!.id
const ids = (days: { items: { exerciseId: string }[] }[]) => days.map((d) => d.items.map((i) => i.exerciseId))

describe('planes prearmados (D-138)', () => {
  it('cada uno explica a favor, en contra y para quién, sin ids repetidos', () => {
    expect(new Set(SPLITS.map((s) => s.id)).size).toBe(SPLITS.length)
    for (const s of SPLITS) {
      expect(s.pros.length, s.id).toBeGreaterThan(1)
      expect(s.cons.length, s.id).toBeGreaterThan(1)
      expect(s.fits && s.summary, s.id).toBeTruthy()
      expect(new Set(s.templates.map((t) => t.name)).size, s.id).toBe(s.templates.length)
      expect(splitById(s.id)).toBe(s)
    }
  })
  it('con cualquier equipo arma todos los días, sin repetir ejercicio, dentro del desgaste y del tope de series', () => {
    for (const gear of GEARS) for (const s of SPLITS) {
      const exercises = starterExercises(gear)
      const byId = new Map(exercises.map((e) => [e.id, e]))
      const plan = buildSplit(s, input({ exercises }))
      expect(plan.map((d) => d.name)).toEqual(s.templates.map((t) => t.name))
      for (const d of plan) {
        expect(d.items.length, `${gear} ${s.id} ${d.name}`).toBeGreaterThanOrEqual(2)
        expect(new Set(d.items.map((i) => i.exerciseId)).size).toBe(d.items.length)
        expect(Math.max(...d.items.map((i) => i.sets))).toBeLessThanOrEqual(4)
        expect(dayFatigue({ ...d, id: 'x' }, byId).total).toBeLessThanOrEqual(FATIGUE_BUDGET)
      }
    }
  })
  it('las frases que dicen "dos veces" son ciertas', () => {
    for (const s of SPLITS) if (s.pros.some((p) => /^Cada (músculo|zona grande) trabaja dos veces/.test(p))) expect(Math.min(...Object.values(zoneFrequency(s))), s.id).toBeGreaterThanOrEqual(2)
    expect(zoneFrequency(splitById('bro5')!)).toEqual({ Pecho: 1, Espalda: 1, Pierna: 1 })
  })
  it('fuerza: 4 a 6 en sentadilla y presses, primero, y se repiten; el resto con su rango', () => {
    const plan = buildSplit(splitById('strength3')!, input())
    const heavy = (d: (typeof plan)[number]) => d.items.filter((i) => i.rangeOverride).map((i) => i.exerciseId)
    expect(heavy(plan[0]!).sort()).toEqual(heavy(plan[2]!).sort())
    expect(heavy(plan[0]!)).toHaveLength(2)
    for (const d of plan) expect(d.items.slice(0, heavy(d).length).every((i) => i.rangeOverride?.join() === STRENGTH_RANGE.join())).toBe(true)
    expect(plan[1]!.items.find((i) => i.exerciseId.startsWith('rdl'))!.rangeOverride).toBeUndefined()
  })
  it('conserva los rangos que habías ajustado, menos los de un plan de fuerza', () => {
    const cur = (r: [number, number]): PlanDay[] => [{ id: 'a', name: 'a', weekday: 1, items: [{ exerciseId: 'bench_flat_barbell', sets: 3, alt: [], rangeOverride: r }] }]
    const bench = (r: [number, number]) => buildSplit(splitById('ul4')!, input({ usage: new Map([['bench_flat_barbell', 9]]) }), cur(r)).flatMap((d) => d.items).find((i) => i.exerciseId === 'bench_flat_barbell')!
    expect(bench([8, 11]).rangeOverride).toEqual([8, 11])
    expect(bench([4, 6]).rangeOverride).toBeUndefined()
  })
})

describe('recomendación', () => {
  it('según objetivo, días, experiencia y tiempo', () => {
    expect([1, 2, 3, 4, 5, 6].map((days) => best({ days }))).toEqual(['full1', 'full2', 'full3', 'ul4', 'hybrid5', 'ppl6'])
    expect(best({ goal: 'strength', days: 3 })).toBe('strength3')
    expect(best({ goal: 'strength', days: 5 })).toBe('strength4')
    expect(best({ goal: 'lower' })).toBe('lower4')
    expect(best({ goal: 'maintain', days: 6 })).toBe('full2')
    expect(best({ days: 3, short: true })).toBe('full3_short')
  })
  it('a quien recién empieza: ni Bro Split, ni 5 días o más, ni fuerza', () => {
    for (const goal of GOALS) for (let days = 1; days <= MAX_DAYS; days++) for (const short of [true, false]) {
      const s = splitById(best({ goal, days, short, level: 'new' }))!
      expect(s.kind).not.toBe('bro')
      expect(s.goal).not.toBe('strength')
      expect(s.templates.length).toBeLessThan(5)
    }
  })
  it('nunca ofrece uno que pida más días, y siempre dice por qué', () => {
    for (const goal of GOALS) for (let days = 1; days <= MAX_DAYS; days++) {
      const p: Prefs = { goal, days, level: 'trained', short: false }
      for (const s of rankSplits(p)) {
        expect(s.templates.length).toBeLessThanOrEqual(days)
        expect(splitReasons(s, p).length).toBeGreaterThan(0)
      }
    }
    expect(splitReasons(splitById('full2')!, { goal: 'strength', days: 2, level: 'trained', short: false }).join()).toContain('no hay un plan específico')
    expect(splitReasons(splitById('full3')!, { goal: 'strength', days: 3, level: 'new', short: false }).join()).toContain('Primero conviene aprender')
  })
  it('el objetivo arranca según la fase del bloque', () => {
    expect([goalOfPhase('cut'), goalOfPhase('maintain'), goalOfPhase('bulk'), goalOfPhase(undefined)]).toEqual(['fat', 'maintain', 'muscle', 'muscle'])
  })
})

describe('con tus ejercicios', () => {
  const pick = (...x: string[]): Exercise[] => x.map((id) => structuredClone(CATALOG.find((c) => c.id === id)!))
  it('del catálogo solo completa lo que falta', () => {
    const mine = pick('bench_flat_barbell', 'chest_press_machine', 'pulldown_neutral')
    const pool = withCatalogGaps(mine, [{ name: 'x', slots: [['chest', 'c'], ['lats', 'c'], ['quads', 'c'], ['quads', 'c']] }])
    const added = pool.slice(3)
    expect(added).toHaveLength(2)
    expect(added.every((e) => e.primary.includes('quads'))).toBe(true)
  })
  it('un archivado no tapa el hueco ni se usa', () => {
    const mine = [{ ...pick('leg_press_45')[0]!, archived: true }, ...pick('pulldown_neutral')]
    const pool = withCatalogGaps(mine, [{ name: 'x', slots: [['quads', 'c']] }])
    expect(pool).toHaveLength(3)
    expect(pool[2]!.id).not.toBe('leg_press_45')
  })
  it('respeta el equipo que se deduce', () => {
    expect([gearOf(pick('ohp_db')), gearOf(pick('ohp_db', 'squat_barbell')), gearOf(pick('ohp_db', 'pec_deck')), gearOf([])]).toEqual(['dumbbells', 'barbell', 'gym', 'gym'])
    const pool = withCatalogGaps(pick('ohp_db'), SPLITS.flatMap((s) => s.templates))
    expect(gearOf(pool)).toBe('dumbbells')
  })
  it('usa primero el que más hiciste', () => {
    expect(ids(buildSplit(splitById('ul4')!, input({ usage: new Map([['pec_deck', 0], ['bench_flat_db', 5]]) })))[0]).toContain('bench_flat_db')
  })
  it('alta: el reparto elegido llega al plan con el tope de la experiencia', () => {
    const plan = starterPlan({ gear: 'gym', level: 'new', weekdays: [1, 3, 5], priority: [], build: (i) => buildSplit(splitById('ppl3')!, i) })
    expect(plan.map((d) => [d.id, d.name])).toEqual([['plan-1', 'Empuje'], ['plan-3', 'Tirón'], ['plan-5', 'Pierna']])
    expect(Math.max(...plan.flatMap((d) => d.items.map((i) => i.sets)))).toBeLessThanOrEqual(3)
  })
})

describe('días sueltos y a mano (D-137)', () => {
  it('cada día prearmado sale con ejercicios y 3 series como máximo', () => {
    for (const t of DAY_TEMPLATES) {
      const d = buildDay(t, 6, input({ maxSets: 5 }))
      expect(d).toMatchObject({ name: t.name, weekday: 6 })
      expect(d.items.length, t.name).toBe(t.slots.length)
      expect(Math.max(...d.items.map((i) => i.sets))).toBeLessThanOrEqual(3)
    }
  })
  it('cambiar los días conserva lo armado', () => {
    const a = syncDays([], [3, 1])
    expect(a.map((d) => [d.id, d.weekday])).toEqual([['plan-1', 1], ['plan-3', 3]])
    const edited = a.map((d) => (d.weekday === 3 ? { ...d, name: 'Mío' } : d))
    expect(syncDays(edited, [3, 5]).map((d) => d.name)).toEqual(['Mío', 'Día 2'])
  })
  it('tope de series, días por defecto y minutos', () => {
    expect([maxSetsFor({ level: 'new', short: false }), maxSetsFor({ level: 'trained', short: true }), maxSetsFor({ level: 'trained', short: false })]).toEqual([3, 3, 4])
    expect(defaultWeekdays(3, [1, 2, 4])).toEqual([1, 2, 4])
    expect(defaultWeekdays(4, [1, 2, 4])).toEqual([1, 2, 4, 5])
    for (const n of [1, 2, 3, 4, 5, 6]) expect(new Set(defaultWeekdays(n)).size).toBe(n)
    const byId = new Map(all.map((e) => [e.id, e]))
    expect(dayMinutes({ items: [{ exerciseId: 'ohp_db', sets: 4, alt: [] }] }, byId)).toBe(15)
    expect(dayMinutes({ items: [{ exerciseId: 'ohp_db', sets: 4, alt: [] }] }, byId, 2.8)).toBe(30)
    expect(dayMinutes({ items: [] }, byId)).toBe(0)
  })
})
