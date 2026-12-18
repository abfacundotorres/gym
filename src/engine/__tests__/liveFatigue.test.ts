import { describe, expect, it } from 'vitest'
import { completionRate, liveFatigue, rirFactor, sessionLoad, setLoad, usualLoad } from '../liveFatigue'
import type { Exercise, PlanDay, Session, SetEntry } from '../types'

const ex = (id: string, primary: string[], secondary: string[]) => ({ id, primary, secondary, cardio: false }) as unknown as Exercise
const E = new Map<string, Exercise>([
  ['comp', ex('comp', ['chest'], ['triceps'])], // costo 2
  ['iso', ex('iso', ['biceps'], [])], // costo 1
  ['rdl', ex('rdl', ['hamstrings'], ['lower_back'])], // costo 3
])
const set = (o: Partial<SetEntry> = {}): SetEntry => ({ id: Math.random().toString(), type: 'W', weight: 10, reps: 8, ...o }) as SetEntry
const item = (exerciseId: string, sets: SetEntry[], extra = {}) => ({ exerciseId, sets, ...extra })
const sess = (items: ReturnType<typeof item>[], o: Partial<Session> = {}): Session =>
  ({ id: 's', planDayId: 'd', date: '2026-11-09', status: 'in_progress', items, ...o }) as unknown as Session
const plan = (items: [string, number, boolean?][]): PlanDay => ({ id: 'd', name: 'D', weekday: 1, items: items.map(([exerciseId, sets, optional]) => ({ exerciseId, sets, alt: [], ...(optional ? { optional } : {}) })) })

describe('rirFactor y setLoad', () => {
  it('escala por cercanía al fallo', () => {
    expect([undefined, 0, 1, 2, 3, 5].map(rirFactor)).toEqual([1, 1.5, 1.25, 1, 0.75, 0.75])
  })
  it('costo × RIR × rest-pause o drop; el calentamiento no cuenta', () => {
    const c = E.get('comp')!
    expect(setLoad(c, { type: 'W', rir: 0 })).toBe(3)
    expect(setLoad(c, { type: 'W', rir: 2 })).toBe(2)
    expect(setLoad(c, { type: 'W', rir: 2, flag: 'rp' })).toBeCloseTo(2.6)
    expect(setLoad(c, { type: 'W', rir: 2, flag: 'drop' })).toBeCloseTo(2.6)
    expect(setLoad(c, { type: 'W', rir: 2, flag: 'rebote' })).toBe(2)
    expect(setLoad(c, { type: 'A', rir: 0 })).toBe(0)
  })
  it('sessionLoad suma todo y salta ejercicios desconocidos', () => {
    expect(sessionLoad({ items: [item('comp', [set(), set()]), item('iso', [set({ rir: 0 })]), item('nope', [set()])] }, E)).toBe(4 + 1.5)
  })
})

describe('usualLoad', () => {
  const past = (n: number, load: number, o: Partial<Session> = {}) =>
    sess([item('iso', Array.from({ length: load }, () => set()))], { id: `p${n}`, date: `2026-10-${String(10 + n).padStart(2, '0')}`, status: 'finished', ...o })
  it('mediana de las últimas 6 del mismo día, con mínimo 4', () => {
    expect(usualLoad([past(1, 10), past(2, 20), past(3, 30)], 'd', E)).toBeNull()
    expect(usualLoad([past(1, 10), past(2, 20), past(3, 30), past(4, 40)], 'd', E)).toBe(25)
  })
  it('las sesiones extra no son parte del habitual del día', () => {
    const base = [past(1, 10), past(2, 20), past(3, 30)]
    expect(usualLoad([...base, past(4, 99, { extra: true })], 'd', E)).toBeNull()
    expect(usualLoad([...base, past(4, 40)], 'd', E)).toBe(25)
  })
  it('una sesión repetida en la lista cuenta una sola vez', () => {
    const three = [past(1, 10), past(2, 20), past(3, 30)]
    expect(usualLoad([...three, ...three, ...three], 'd', E)).toBeNull()
  })
  it('ignora otro día, deload, vuelta, sin terminar y la sesión actual; solo las 6 más nuevas', () => {
    const base = [past(1, 10), past(2, 20), past(3, 30), past(4, 40)]
    const noise = [past(5, 99, { planDayId: 'otro' }), past(6, 99, { deload: true }), past(7, 99, { comebackDays: 9 }), past(8, 99, { status: 'in_progress' }), past(9, 99, { id: 'cur' })]
    expect(usualLoad([...base, ...noise], 'd', E, 'cur')).toBe(25)
    const many = [1, 2, 3, 4, 5, 6, 7].map((n) => past(n, (n - 1) * 10))
    expect(usualLoad(many, 'd', E)).toBe(35) // la más vieja (0) queda afuera: mediana de 10..60
  })
})

describe('liveFatigue', () => {
  const p = plan([['comp', 3], ['iso', 3], ['rdl', 3]])
  const done = (n: number, o: Partial<SetEntry> = {}) => Array.from({ length: n }, () => set(o))
  it('con menos de 4 series hechas no dice nada', () => {
    expect(liveFatigue(sess([item('comp', done(3)), item('iso', []), item('rdl', [])]), p, E, [], 40)).toBeNull()
  })
  it('usa el presupuesto fijo sin historial y proyecta lo que falta', () => {
    // comp 3 series (6) + iso 1 serie (1) = 7 usado; faltan iso 2 (2) + rdl 3 (9) = 11 al ritmo 1 → 18
    const r = liveFatigue(sess([item('comp', done(3)), item('iso', done(1)), item('rdl', [])]), p, E, [], 40)!
    expect(r.used).toBe(7)
    expect(r.projected).toBe(18)
    expect(r.reference).toBe(40)
    expect(r.usual).toBe(false)
    expect(r.level).toBe('ok')
    expect(r.trim).toEqual([])
  })
  it('el ritmo de esfuerzo observado escala lo que falta, con piso y techo', () => {
    // todo a RIR 0: ratio 1,5 (en el techo): faltante 11 × 1,5 = 16,5; usado 7 × 1,5 = 10,5
    const hard = liveFatigue(sess([item('comp', done(3, { rir: 0 })), item('iso', done(1, { rir: 0 })), item('rdl', [])]), p, E, [], 40)!
    expect(hard.used).toBe(10.5)
    expect(hard.projected).toBeCloseTo(27)
    const easy = liveFatigue(sess([item('comp', done(3, { rir: 4 })), item('iso', done(1, { rir: 4 })), item('rdl', [])]), p, E, [], 40)!
    expect(easy.projected).toBeCloseTo(5.25 + 11 * 0.75)
  })
  it('compara con tu habitual y marca high y over con los umbrales', () => {
    const past = (n: number, load: number) => sess([item('iso', done(load))], { id: `p${n}`, date: `2026-10-${10 + n}`, status: 'finished' })
    const hist = [1, 2, 3, 4].map((n) => past(n, 10)) // habitual 10
    const cur = (rdlSets: number) => sess([item('comp', done(2)), item('iso', done(2)), item('rdl', done(rdlSets))], { id: 'c' })
    // usado 4+2 = 6 (+3 por serie de rdl) ; sin faltantes si el plan se cumple: plan comp 3/iso 3/rdl 3
    const plan2 = plan([['comp', 2], ['iso', 2], ['rdl', 1]])
    const ok = liveFatigue(cur(1), plan2, E, hist, 40)! // 6+3 = 9 ≤ 11
    expect(ok.level).toBe('ok')
    expect(ok.usual).toBe(true)
    expect(ok.reference).toBe(10)
    const high = liveFatigue(cur(1), plan2, E, [1, 2, 3, 4].map((n) => past(n, 8)), 40)! // 9 > 8,8 ; ≤ 10
    expect(high.level).toBe('high')
    const over = liveFatigue(cur(1), plan2, E, [1, 2, 3, 4].map((n) => past(n, 6)), 40)! // 9 > 7,5
    expect(over.level).toBe('over')
  })
  it('propone saltear lo último sin empezar, hasta 2, y solo lo que ayuda', () => {
    const past = (n: number) => sess([item('iso', done(10))], { id: `p${n}`, date: `2026-10-${10 + n}`, status: 'finished' })
    const hist = [1, 2, 3, 4].map(past)
    const s = sess([item('comp', done(4)), item('iso', []), item('rdl', []), item('iso', [])], { id: 'c' })
    s.items[3]!.exerciseId = 'iso'
    const p3 = plan([['comp', 4], ['iso', 3], ['rdl', 3]])
    const r = liveFatigue(s, p3, E, hist, 40)!
    // usado 8; faltan iso 3 (3) + rdl 3 (9) + iso (4º ítem: target de iso = 3) 3 → proyectado 8+3+9+3 = 23 > 12,5 (over)
    expect(r.level).toBe('over')
    expect(r.trim.length).toBeLessThanOrEqual(2)
    expect(r.trim[0]).toBe(3)
    expect(r.trim).not.toContain(0)
  })
  it('no cuenta salteados ni opcionales como faltante', () => {
    const base = sess([item('comp', done(4)), item('iso', [], { skipped: true }), item('rdl', [])])
    const withOpt = plan([['comp', 4], ['iso', 3], ['rdl', 3, true]])
    const r = liveFatigue(base, withOpt, E, [], 40)!
    expect(r.projected).toBe(8)
  })
  it('el techo del ritmo es 1,5 aunque haya rest-pause a RIR 0', () => {
    const r = liveFatigue(sess([item('comp', done(3, { rir: 0, flag: 'rp' })), item('iso', done(1, { rir: 0, flag: 'rp' })), item('rdl', [])]), p, E, [], 40)!
    // usado: 3×2×1,5×1,3 + 1×1,5×1,3 = 11,7 + 1,95; neutro 7 → ratio 1,95 → 1,5; faltan 11 × 1,5
    expect(r.projected).toBeCloseTo(13.65 + 16.5)
  })
  it('sin ejercicios conocidos no se rompe', () => {
    const r = liveFatigue(sess([item('x1', done(2)), item('x2', done(2))]), plan([['x1', 2], ['x2', 2]]), E, [], 40)!
    expect(r.used).toBe(0)
    expect(r.projected).toBe(0)
  })
  it('un ejercicio cambiado de un opcional tampoco cuenta como faltante', () => {
    const s = sess([item('comp', done(4)), item('iso', [], { swappedFrom: 'rdl' })])
    const r = liveFatigue(s, plan([['comp', 4], ['rdl', 3, true]]), E, [], 40)!
    expect(r.projected).toBe(8)
  })
  it('propone de a lo sumo 2, solo lo que no empezó y lo que hace falta', () => {
    const past = (n: number, l: number) => sess([item('iso', done(l))], { id: `p${n}`, date: `2026-10-${10 + n}`, status: 'finished' })
    const hist = (l: number) => [1, 2, 3, 4].map((n) => past(n, l))
    const items = () => [item('comp', done(4)), item('iso', []), item('iso', []), item('iso', []), item('rdl', [])]
    const pl = plan([['comp', 4], ['iso', 3], ['rdl', 3]])
    // 3 ítems iso con target 3 cada uno (1 c/u... ) y rdl 3 series: usado 8; faltan 3+3+3+9 = 18 → 26
    const big = liveFatigue(sess(items(), { id: 'c' }), pl, E, hist(5), 40)!
    expect(big.trim).toEqual([4, 3])
    // ref 20: over (26 > 25); saltear rdl (−9) deja 17 ≤ 22: alcanza con uno
    const one = liveFatigue(sess(items(), { id: 'c' }), pl, E, hist(20), 40)!
    expect(one.level).toBe('over')
    expect(one.trim).toEqual([4])
    // un ejercicio ya empezado no se propone, ni uno que el plan no pide
    const started = sess([item('comp', done(4)), item('iso', []), item('iso', []), item('iso', []), item('rdl', done(1))], { id: 'c' })
    expect(liveFatigue(started, pl, E, hist(5), 40)!.trim).not.toContain(4)
    const extra = sess([item('comp', done(4)), item('iso', []), item('rdl', []), item('curl_x', [])], { id: 'c' })
    expect(liveFatigue(extra, pl, E, hist(5), 40)!.trim).not.toContain(3)
  })
  it('en el borde exacto de over es high', () => {
    const hist = [1, 2, 3, 4].map((n) => sess([item('iso', done(8))], { id: `p${n}`, date: `2026-10-${10 + n}`, status: 'finished' }))
    const s = sess([item('comp', done(2)), item('iso', done(3)), item('rdl', done(1))], { id: 'c' }) // usado 4+3+3 = 10
    const r = liveFatigue(s, plan([['comp', 2], ['iso', 3], ['rdl', 1]]), E, hist, 40)!
    expect(r.projected).toBe(10)
    expect(r.level).toBe('high')
  })
})

describe('completionRate (D-124)', () => {
  const pl = plan([['comp', 4], ['iso', 4]]) // 8 series planificadas
  const past = (n: number, sets: number, o: Partial<Session> = {}) =>
    sess([item('comp', Array.from({ length: sets }, () => set()))], { id: `p${n}`, date: `2026-10-${10 + n}`, status: 'finished', ...o })
  const rate = (setsList: number[], o: Partial<Session> = {}) => completionRate(setsList.map((x, i) => past(i + 1, x, o)), pl, 'd')
  it('una sesión repetida en la lista cuenta una sola vez', () => {
    const three = [past(1, 2), past(2, 2), past(3, 2)]
    expect(completionRate([...three, ...three], pl, 'd')).toBe(1)
  })
  it('sin plan o con menos de 4 sesiones es 1', () => {
    expect(completionRate([past(1, 2), past(2, 2), past(3, 2), past(4, 2)], undefined, 'd')).toBe(1)
    expect(rate([2, 2, 2])).toBe(1)
  })
  it('mediana de hechas sobre planificadas', () => {
    expect(rate([6, 6, 6, 6])).toBe(0.75)
    expect(rate([4, 6, 6, 8])).toBe(0.75) // mediana de 0,5 0,75 0,75 1
  })
  it('mira solo las 6 más nuevas', () => {
    expect(rate([0, 2, 3, 4, 5, 6, 7])).toBe(0.5625) // sin la más vieja: mediana de 2..7 series sobre 8
  })
  it('tiene piso 0,5 y techo 1', () => {
    expect(rate([1, 1, 1, 1])).toBe(0.5)
    expect(rate([12, 12, 12, 12])).toBe(1)
  })
  it('ignora otro día, deload y sin terminar', () => {
    expect(rate([6, 6, 6, 6], { planDayId: 'otro' })).toBe(1)
    expect(rate([6, 6, 6, 6], { deload: true })).toBe(1)
    expect(rate([6, 6, 6, 6], { status: 'in_progress' })).toBe(1)
  })
  it('achica la proyección: lo que falta se escala por lo que solés completar', () => {
    const hist = [1, 2, 3, 4].map((n) => past(n, 4)) // 4 de 8 → 0,5
    const cur = sess([item('comp', done4()), item('iso', [])], { id: 'c' })
    function done4() { return Array.from({ length: 4 }, () => set()) }
    const r = liveFatigue(cur, pl, E, hist, 40)!
    // usado 8; faltan iso 4 × costo 1 = 4 → ×0,5 = 2; (sin historial de carga sería 12)
    expect(r.projected).toBe(10)
    const sin = liveFatigue(cur, pl, E, [], 40)!
    expect(sin.projected).toBe(12)
  })
})
