import { describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { seedSchema } from '../../data/schemas'
import { seedToData } from '../../data/seedImport'
import { todaysRecommendation } from '../../features/session/recommendation'
import { exposuresOf } from '../history'
import { deloadWeight } from '../periodization'
import { SORE_WINDOW_DAYS, musclesToAsk, soreExcluded, soreFactor, soreLevelFor } from '../soreness'
import type { Exercise, PlanItem, Session, SetEntry } from '../types'

const data = seedToData(seedSchema.parse(fixture), 0)
const ex = new Map(data.exercises.map((e) => [e.id, e])) as Map<string, Exercise>
const E = (id: string) => ex.get(id)!
const K = 4.2
let n = 0
const W = (weight: number, reps: number): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps })
const sess = (date: string, items: Session['items'], extra: Partial<Session> = {}): Session => ({
  id: `x-${date}-${n++}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items, exerciseIds: items.map((i) => i.exerciseId), ...extra,
})

describe('agujetas (D-90)', () => {
  it('carga según el nivel: 1 no baja, 2 → −5 %, 3 → −10 %', () => {
    expect([undefined, 1, 2, 3].map((l) => soreFactor(l as 1 | 2 | 3 | undefined))).toEqual([null, null, 0.95, 0.9])
    expect([undefined, 1, 2, 3].map((l) => soreExcluded(l as 1 | 2 | 3 | undefined))).toEqual([false, false, true, true])
  })

  it('el nivel de un ejercicio es el mayor de sus músculos primarios; sin agujetas o cardio, ninguno', () => {
    expect(soreLevelFor(E('bench_flat_barbell'), { chest: 2, biceps: 3 })).toBe(2)
    expect(soreLevelFor(E('bench_flat_barbell'), { chest: 1, [E('bench_flat_barbell').primary[0]!]: 3 })).toBe(3)
    expect(soreLevelFor(E('curl_incline_db'), { chest: 3 })).toBeUndefined()
    expect(soreLevelFor(E('bench_flat_barbell'), undefined)).toBeUndefined()
    expect(soreLevelFor(E('stair_climber'), { quads: 3, glutes: 3 })).toBeUndefined()
  })

  describe('por qué músculos se pregunta', () => {
    const today = [E('bench_flat_barbell'), E('curl_incline_db'), E('stair_climber')]
    const chest = sess('2026-11-05', [{ exerciseId: 'incline_db_press', sets: [W(25, 8)] }])
    it('solo los de hoy que se entrenaron en los últimos días, en el orden del plan', () => {
      expect(musclesToAsk(today, [chest], ex, '2026-11-09')).toEqual(['chest'])
      const both = sess('2026-11-06', [{ exerciseId: 'curl_incline_db', sets: [W(15, 10)] }])
      expect(musclesToAsk(today, [both, chest], ex, '2026-11-09')).toEqual(['chest', 'biceps'])
    })
    it('nada si pasó la ventana, si no estaba terminada o si no hizo series efectivas', () => {
      expect(SORE_WINDOW_DAYS).toBe(5)
      expect(musclesToAsk(today, [sess('2026-11-03', chest.items)], ex, '2026-11-09')).toEqual([])
      expect(musclesToAsk(today, [{ ...chest, status: 'in_progress' }], ex, '2026-11-09')).toEqual([])
      expect(musclesToAsk(today, [sess('2026-11-05', [{ exerciseId: 'incline_db_press', sets: [] }])], ex, '2026-11-09')).toEqual([])
      expect(musclesToAsk(today, [sess('2026-11-05', [{ exerciseId: 'incline_db_press', sets: [W(25, 8)], skipped: true }])], ex, '2026-11-09')).toEqual([])
    })
  })

  it('un ejercicio hecho con agujetas de 2 o más no es base de progresión; con 1 sí', () => {
    const mk = (sore?: 1 | 2 | 3) => sess('2026-11-05', [{ exerciseId: 'bench_flat_barbell', sets: [W(25, 8)], ...(sore ? { sore } : {}) }])
    expect(exposuresOf([mk()], 'bench_flat_barbell')).toHaveLength(1)
    expect(exposuresOf([mk(1)], 'bench_flat_barbell')).toHaveLength(1)
    expect(exposuresOf([mk(2)], 'bench_flat_barbell')).toHaveLength(0)
    expect(exposuresOf([mk(3)], 'bench_flat_barbell')).toHaveLength(0)
    expect(exposuresOf([mk(3)], 'bench_flat_barbell', { includeDeload: true })).toHaveLength(1)
  })

  describe('la sugerencia de hoy', () => {
    // 3 series al tope del rango: sin agujetas toca subir.
    const bench = E('bench_flat_barbell')
    const item: PlanItem = { exerciseId: bench.id, sets: 3, alt: [] }
    const history = [sess('2026-11-02', [{ exerciseId: bench.id, sets: [W(25, 10), W(25, 10), W(25, 10)] }])]
    const today = (extra: Partial<Session> = {}) => ({ id: 'hoy', date: '2026-11-09', ...extra })
    const rec = (extra: Partial<Session> = {}, sore?: 1 | 2 | 3) => todaysRecommendation(bench, today(extra), item, history, K, undefined, sore)

    it('sin nada, sube', () => {
      expect(rec().rec).toMatchObject({ status: 'increase', weight: 27.5 })
    })
    it('llegar muy cansado o con resaca: mismo peso y una serie menos', () => {
      const r = rec({ offDay: true })
      expect(r.rec).toMatchObject({ status: 'same', weight: 25, held: true, message: 'Hoy mantené el peso: venís cansado' })
      expect(r.fewer).toBe(true)
      expect(r.holdReason).toBe('offDay')
    })
    it('agujetas 1: mismo peso, sin bajar, mismas series', () => {
      const r = rec({}, 1)
      expect(r.rec).toMatchObject({ status: 'same', weight: 25, held: true })
      expect(r.fewer).toBe(false)
      expect(r.holdReason).toBe('sore')
    })
    it('agujetas 2: −5 % de la carga con las reps de la última vez', () => {
      const r = rec({}, 2)
      expect(r.rec.weight).toBe(deloadWeight(bench, 25, K, 0.95))
      expect(r.rec.weight).toBeLessThan(25)
      expect(r.rec.targets).toEqual([10, 10, 10])
      expect(r.fewer).toBe(false)
    })
    it('agujetas 3: −10 % y se sugiere una serie menos', () => {
      const r = rec({}, 3)
      expect(r.rec.weight).toBe(deloadWeight(bench, 25, K, 0.9))
      // con discos de 2,5 por lado el −5 % y el −10 % pueden caer en el mismo escalón: nunca más carga que con 2
      expect(r.rec.weight!).toBeLessThanOrEqual(deloadWeight(bench, 25, K, 0.95)!)
      expect(r.rec.weight).toBeLessThan(25)
      expect(r.fewer).toBe(true)
    })
    it('en deload o vuelta tras una pausa mandan esos, no las agujetas', () => {
      const d = rec({ deload: true }, 3)
      expect(d.rec.message).toBe('Deload')
      expect(d.holdReason).toBeNull()
      expect(rec({ comebackDays: 15 }, 3).holdReason).toBeNull()
    })
  })
})
