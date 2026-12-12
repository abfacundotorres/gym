import { describe, expect, it } from 'vitest'
import { dayFatigue, FATIGUE_BUDGET } from '../fatigue'
import { buildPlan, MAX_DAYS, MAX_SETS, MIN_SETS, templatesFor, type BuildInput } from '../planBuilder'
import { plannedByDay } from '../distribution'
import { MUSCLES, type Exercise, type Muscle } from '../types'

const ex = (id: string, family: string, primary: Muscle[], secondary: Muscle[] = [], extra: Partial<Exercise> = {}): Exercise =>
  ({ id, name: id, family, unit: 'total', primary, secondary, range: [8, 12], increment: 2.5, restSec: 90, ...extra }) as unknown as Exercise
const CAT: Exercise[] = [
  ex('bench', 'press_h', ['chest'], ['triceps', 'delt_front']),
  ex('incline', 'press_i', ['chest'], ['triceps', 'delt_front']),
  ex('fly', 'fly', ['chest']),
  ex('ohp', 'press_v', ['delt_front'], ['triceps']),
  ex('pulldown', 'jalon', ['lats'], ['biceps']),
  ex('pulldown2', 'jalon', ['lats'], ['biceps']),
  ex('row', 'remo', ['upper_back'], ['lats', 'biceps']),
  ex('row2', 'remo', ['upper_back'], ['lats', 'biceps']),
  ex('lateral', 'lat', ['delt_side']),
  ex('pushdown', 'tri', ['triceps']),
  ex('curl', 'bic', ['biceps']),
  ex('curl2', 'bic', ['biceps']),
  ex('squat', 'sent', ['quads'], ['glutes']),
  ex('leg_press', 'prensa', ['quads'], ['glutes']),
  ex('rdl', 'bisagra', ['hamstrings'], ['glutes', 'lower_back']),
  ex('leg_curl', 'curl_f', ['hamstrings']),
  ex('leg_ext', 'ext', ['quads']),
  ex('calf', 'gem', ['calves']),
  ex('stairs', 'cardio', [], [], { cardio: true }),
  ex('old', 'x', ['chest'], [], { archived: true }),
]
const TARGET = Object.fromEntries(MUSCLES.map((m) => [m, [6, 12] as [number, number]])) as Record<Muscle, [number, number]>
const input = (weekdays: number[], o: Partial<BuildInput> = {}): BuildInput => ({ weekdays, priority: [], exercises: CAT, usage: new Map(), volumeTarget: TARGET, ...o })
const byId = new Map(CAT.map((e) => [e.id, e]))

describe('templatesFor', () => {
  it('1 a 6 días', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => templatesFor(n).length)).toEqual([1, 2, 3, 4, 5, 6])
    expect(templatesFor(4).map((t) => t.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B'])
    expect(templatesFor(5).map((t) => t.name)).toEqual(['Empuje', 'Tirón', 'Pierna A', 'Torso', 'Pierna B'])
  })
})

describe('buildPlan', () => {
  it('sin días no arma nada; más de 6 se corta; repetidos y desordenados se normalizan', () => {
    expect(buildPlan(input([]))).toEqual([])
    expect(buildPlan(input([0, 1, 2, 3, 4, 5, 6]))).toHaveLength(MAX_DAYS)
    expect(buildPlan(input([4, 1, 1])).map((d) => d.weekday)).toEqual([1, 4])
  })
  it('asigna cada día a un día de la semana en orden', () => {
    expect(buildPlan(input([1, 3, 5, 6])).map((d) => [d.name, d.weekday])).toEqual([['Torso A', 1], ['Pierna A', 3], ['Torso B', 5], ['Pierna B', 6]])
  })
  it('sin archivados, sin cardio y sin repetir ejercicio en un día', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      for (const d of buildPlan(input(Array.from({ length: n }, (_, i) => i + 1)))) {
        const ids = d.items.map((i) => i.exerciseId)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids).not.toContain('old')
        expect(ids).not.toContain('stairs')
        for (const i of d.items) expect(i.sets).toBeGreaterThanOrEqual(MIN_SETS)
        for (const i of d.items) expect(i.sets).toBeLessThanOrEqual(MAX_SETS)
      }
    }
  })
  it('el ejercicio más usado va primero en su hueco y el mismo hueco rota de variante entre días', () => {
    const plan = buildPlan(input([1, 2, 4, 5], { usage: new Map([['incline', 9], ['pulldown2', 5]]) }))
    expect(plan[0]!.items.map((i) => i.exerciseId)).toContain('incline')
    expect(plan[0]!.items.map((i) => i.exerciseId)).toContain('pulldown2')
    // Torso B: otra variante de pecho y de dorsal.
    expect(plan[2]!.items.map((i) => i.exerciseId)).not.toContain('incline')
    expect(plan[2]!.items.map((i) => i.exerciseId)).toContain('bench')
    expect(plan[2]!.items.map((i) => i.exerciseId)).toContain('pulldown')
  })
  it('las alternativas son de la misma familia', () => {
    const plan = buildPlan(input([1, 4]))
    for (const d of plan) for (const i of d.items) for (const a of i.alt) expect(byId.get(a)!.family).toBe(byId.get(i.exerciseId)!.family)
  })
  it('lo que más cansa va primero', () => {
    for (const d of buildPlan(input([1, 2, 4, 5]))) {
      const costs = d.items.map((i) => (byId.get(i.exerciseId)!.secondary.length === 0 ? 1 : byId.get(i.exerciseId)!.secondary.includes('lower_back') ? 3 : 2))
      expect(costs).toEqual([...costs].sort((a, b) => b - a))
    }
    const lower = buildPlan(input([1, 2, 4, 5]))[1]!
    expect(lower.items[0]!.exerciseId).toBe('rdl')
  })
  it('un músculo priorizado recibe el techo del objetivo, no el medio', () => {
    const t = Object.fromEntries(MUSCLES.map((m) => [m, [2, 30] as [number, number]])) as Record<Muscle, [number, number]>
    const curls = (plan: ReturnType<typeof buildPlan>) => plan.flatMap((d) => d.items).filter((i) => i.exerciseId.startsWith('curl')).reduce((a, i) => a + i.sets, 0)
    const normal = curls(buildPlan(input([1, 2, 3, 4, 5, 6], { volumeTarget: t })))
    const prio = curls(buildPlan(input([1, 2, 3, 4, 5, 6], { volumeTarget: t, priority: ['biceps'] })))
    expect(prio).toBeGreaterThan(normal)
  })
  it('el techo de volumen (secundarios al 50 %) recorta series', () => {
    const low = Object.fromEntries(MUSCLES.map((m) => [m, [2, 4] as [number, number]])) as Record<Muscle, [number, number]>
    const total = (p: ReturnType<typeof buildPlan>) => p.flatMap((d) => d.items).reduce((a, i) => a + i.sets, 0)
    const capped = buildPlan(input([1, 2, 4, 5], { volumeTarget: low }))
    const wide = Object.fromEntries(MUSCLES.map((m) => [m, [2, 40] as [number, number]])) as Record<Muscle, [number, number]>
    const free = buildPlan(input([1, 2, 4, 5], { volumeTarget: { ...wide, ...Object.fromEntries(MUSCLES.map((m) => [m, [2, 40]])) } }))
    expect(total(capped)).toBeLessThan(total(free))
    // Con un techo posible de cumplir, el volumen efectivo de cada músculo entra.
    const t = Object.fromEntries(MUSCLES.map((m) => [m, [4, 14] as [number, number]])) as Record<Muscle, [number, number]>
    const plan = buildPlan(input([1, 2, 4, 5], { volumeTarget: t }))
    const eff = new Map<Muscle, number>()
    for (const v of plannedByDay(plan.map((d, i) => ({ ...d, id: `p${i}` })), byId).values()) for (const [m, s] of Object.entries(v)) eff.set(m as Muscle, (eff.get(m as Muscle) ?? 0) + s!)
    for (const [m, s] of eff) expect(s, m).toBeLessThanOrEqual(14)
  })
  it('ningún día pasa del presupuesto de fatiga', () => {
    const big = Object.fromEntries(MUSCLES.map((m) => [m, [20, 30] as [number, number]])) as Record<Muscle, [number, number]>
    for (const n of [1, 2, 3, 4]) {
      for (const d of buildPlan(input(Array.from({ length: n }, (_, i) => i + 1), { volumeTarget: big }))) {
        expect(dayFatigue({ ...d, id: 'x' }, byId).total).toBeLessThanOrEqual(FATIGUE_BUDGET)
      }
    }
  })
  it('sin ejercicios para un hueco, lo deja afuera sin romper', () => {
    const plan = buildPlan(input([1, 4], { exercises: CAT.filter((e) => e.primary.every((m) => m !== 'calves')) }))
    expect(plan.flatMap((d) => d.items).some((i) => i.exerciseId === 'calf')).toBe(false)
    expect(buildPlan(input([1], { exercises: [] }))[0]!.items).toEqual([])
  })
  it('un día no repite el mismo ejercicio aunque haya un solo candidato para dos huecos', () => {
    const only = CAT.filter((e) => !['curl2', 'pulldown2'].includes(e.id))
    const lower = buildPlan(input([1, 2, 3, 4, 5], { exercises: only }))
    for (const d of lower) expect(new Set(d.items.map((i) => i.exerciseId)).size).toBe(d.items.length)
  })
  it('nunca baja de 2 series por ejercicio, aunque el objetivo sea mínimo', () => {
    const t = Object.fromEntries(MUSCLES.map((m) => [m, [0, 2] as [number, number]])) as Record<Muscle, [number, number]>
    const sets = buildPlan(input([1, 2, 4, 5], { volumeTarget: t })).flatMap((d) => d.items.map((i) => i.sets))
    expect(Math.min(...sets)).toBe(MIN_SETS)
  })
  it('a lo sumo 2 alternativas por ejercicio', () => {
    const many = [...CAT, ex('pulldown3', 'jalon', ['lats'], ['biceps']), ex('pulldown4', 'jalon', ['lats'], ['biceps'])]
    const plan = buildPlan(input([1, 4], { exercises: many }))
    const alts = plan.flatMap((d) => d.items).map((i) => i.alt.length)
    expect(Math.max(...alts)).toBe(2)
  })
  it('sin aislado para un músculo, el hueco usa un compuesto distinto', () => {
    const noFly = CAT.filter((e) => e.id !== 'fly')
    const push = buildPlan(input([1, 2, 3, 4, 5], { exercises: noFly }))[0]!
    expect(push.items.map((i) => i.exerciseId)).toEqual(expect.arrayContaining(['bench', 'incline']))
  })
  it('los ejercicios por tiempo no se eligen', () => {
    const plank = ex('plank', 'core', ['calves'], [], { unit: 'minutes' })
    const plan = buildPlan(input([1, 4], { exercises: [...CAT, plank], usage: new Map([['plank', 99]]) }))
    expect(plan.flatMap((d) => d.items).map((i) => i.exerciseId)).not.toContain('plank')
  })
  it('a igual desgaste, los músculos priorizados van antes', () => {
    const torso = buildPlan(input([1, 2, 4, 5], { priority: ['biceps'] }))[0]!
    const ids = torso.items.map((i) => i.exerciseId)
    expect(ids.indexOf('curl')).toBeLessThan(ids.indexOf('lateral'))
    const plain = buildPlan(input([1, 2, 4, 5]))[0]!.items.map((i) => i.exerciseId)
    expect(plain.indexOf('lateral')).toBeLessThan(plain.indexOf('curl'))
  })
})
