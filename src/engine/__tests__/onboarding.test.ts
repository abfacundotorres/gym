import { describe, expect, it } from 'vitest'
import { CATALOG } from '../catalog'
import { dayFatigue, FATIGUE_BUDGET } from '../fatigue'
import { blankPlan, GEARS, NEW_TARGET, starterExercises, starterPlan, STARTER_MAX_SETS, starterVolume, swapInDay, swapOptions } from '../onboarding'
import type { Muscle } from '../types'

const ids = (g: (typeof GEARS)[number]) => starterExercises(g).map((e) => e.id)
const WEEKS = [[1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]]

describe('ejercicios de partida (D-132)', () => {
  it('cada equipo ofrece solo lo que se puede hacer con él', () => {
    expect(ids('gym')).toHaveLength(CATALOG.length)
    for (const id of ids('dumbbells')) expect(id).toMatch(/db|dumbbell|goblet/)
    expect(ids('dumbbells')).not.toContain('bench_flat_barbell')
    expect(ids('barbell')).toEqual(expect.arrayContaining(['bench_flat_barbell', 'squat_barbell', 'lateral_raise_db']))
    for (const id of ['leg_press_45', 'pulldown_neutral', 'rdl_smith', 'hip_thrust_machine', 'pec_deck', 'back_extension_45', 'curl_cable_low']) expect(ids('barbell')).not.toContain(id)
    // Todo lo que se llama "(barra)" o "(mancuernas)" está clasificado como tal.
    for (const c of CATALOG) if (/\(barra\)|mancuerna/.test(c.name)) expect(ids('barbell'), c.id).toContain(c.id)
  })
  it('nadie nuevo recibe ladrillos, y el catálogo no se modifica', () => {
    const curl = starterExercises('gym').find((e) => e.id === 'leg_curl_seated')!
    expect(curl).toMatchObject({ unit: 'total', increment: 5 })
    curl.primary.push('chest')
    expect(CATALOG.find((c) => c.id === 'leg_curl_seated')).toMatchObject({ unit: 'bricks', primary: ['hamstrings'] })
  })
})

describe('plan de partida', () => {
  it('con cualquier equipo, nivel y cantidad de días sale un plan completo y dentro del presupuesto de fatiga', () => {
    for (const gear of GEARS) for (const level of ['new', 'trained'] as const) for (const weekdays of WEEKS) {
      const exs = new Map(starterExercises(gear).map((e) => [e.id, e]))
      const plan = starterPlan({ gear, level, weekdays, priority: [] })
      const tag = `${gear} ${level} ${weekdays.length}`
      expect(plan.map((d) => d.weekday), tag).toEqual(weekdays)
      const hit = new Set<Muscle>()
      for (const d of plan) {
        expect(d.items.length, `${tag} ${d.name}`).toBeGreaterThanOrEqual(3)
        expect(new Set(d.items.map((i) => i.exerciseId)).size).toBe(d.items.length)
        expect(dayFatigue(d, exs).total, tag).toBeLessThanOrEqual(FATIGUE_BUDGET)
        for (const i of d.items) {
          expect(i.sets, tag).toBeLessThanOrEqual(STARTER_MAX_SETS[level])
          for (const id of [i.exerciseId, ...i.alt]) expect(exs.has(id), `${tag} ${id}`).toBe(true)
          for (const m of exs.get(i.exerciseId)!.primary) hit.add(m)
        }
      }
      for (const m of ['chest', 'lats', 'quads', 'hamstrings'] as const) expect(hit.has(m), `${tag} ${m}`).toBe(true)
    }
  })
  it('quien recién empieza hace menos series y no arranca con barra teniendo máquinas', () => {
    const make = (level: 'new' | 'trained') => starterPlan({ gear: 'gym', level, weekdays: [1, 3, 5], priority: [] })
    const sets = (p: ReturnType<typeof make>) => p.flatMap((d) => d.items).reduce((a, i) => a + i.sets, 0)
    expect(sets(make('new'))).toBeLessThan(sets(make('trained')))
    const first = make('new')[0]!.items.map((i) => i.exerciseId)
    expect(first).toContain('chest_press_machine')
    expect(first.filter((id) => id.includes('barbell'))).toEqual([])
    expect(make('trained')[0]!.items.map((i) => i.exerciseId)).toContain('bench_flat_barbell')
  })
  it('objetivo semanal según experiencia', () => {
    expect(starterVolume('new').chest).toEqual(NEW_TARGET)
    expect(starterVolume('trained').chest).toEqual([6, 12])
  })
  it('a mano: un día vacío por día elegido, en orden y sin repetir', () => {
    expect(blankPlan([5, 1, 5])).toEqual([
      { id: 'plan-1', name: 'Día 1', weekday: 1, items: [] },
      { id: 'plan-5', name: 'Día 2', weekday: 5, items: [] },
    ])
  })
})

describe('cambiar un ejercicio del borrador', () => {
  const exs = starterExercises('gym')
  const day = { id: 'd', name: 'x', weekday: 1, items: [{ exerciseId: 'bench_flat_barbell', sets: 4, alt: ['bench_flat_db'] }, { exerciseId: 'pec_deck', sets: 2, alt: [] }] }
  it('ofrece el mismo músculo, primero la misma familia, sin lo que ya está en el día', () => {
    const o = swapOptions(day, 'bench_flat_barbell', exs)
    expect(o.every((e) => e.primary.includes('chest'))).toBe(true)
    expect(o.slice(0, 2).every((e) => e.family === 'press_horizontal')).toBe(true)
    expect(o.map((e) => e.id)).not.toContain('pec_deck')
    expect(swapOptions(day, 'nada', exs)).toEqual([])
  })
  it('conserva lugar y series; las alternativas son siempre de la familia del que entra', () => {
    expect(swapInDay(day, 'bench_flat_barbell', 'bench_flat_db', exs).items[0]).toEqual({ exerciseId: 'bench_flat_db', sets: 4, alt: ['bench_flat_barbell'] })
    expect(swapInDay(day, 'bench_flat_barbell', 'fly_db', exs).items[0]).toEqual({ exerciseId: 'fly_db', sets: 4, alt: [] })
  })
})
