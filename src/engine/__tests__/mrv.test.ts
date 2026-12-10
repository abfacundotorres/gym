import { describe, expect, it } from 'vitest'
import { muscleCeiling } from '../mrv'
import type { Exercise, Muscle, Session } from '../types'

const ex = { id: 'e', primary: ['chest'], secondary: [] } as unknown as Exercise
const exs = new Map([['e', ex]])
let n = 0
/** Una sesión por semana (lunes 2026-10-05 + 7·w) con `sets` series y feedback de pecho. */
const sess = (w: number, sets: number, fb: { pump?: 1 | 2 | 3; work?: 1 | 2 | 3 }, extra: Partial<Session> = {}): Session => {
  const d = new Date(Date.UTC(2026, 9, 5 + 7 * w)).toISOString().slice(0, 10)
  return {
    id: `m${n++}`, date: d, status: 'finished', exerciseIds: ['e'], feedback: { chest: fb },
    items: [{ exerciseId: 'e', sets: Array.from({ length: sets }, (_, i) => ({ id: `${n}-${i}`, type: 'W' as const, weight: 50, reps: 8 })) }],
    ...extra,
  } as unknown as Session
}
const ok = { pump: 2 as const, work: 2 as const }
const heavy = { pump: 1 as const, work: 3 as const }
const range: [number, number] = [6, 12]
const c = (s: Session[], r = range, m: Muscle = 'chest') => muscleCeiling(m, s, exs, r)

describe('techo de volumen personal (D-108)', () => {
  it('semanas pasadas de rosca con más series que las normales: techo = una serie menos que la menor', () => {
    const s = [sess(0, 8, ok), sess(1, 9, ok), sess(2, 12, heavy), sess(3, 13, heavy)]
    expect(c(s)).toEqual({ muscle: 'chest', ceiling: 11, overWeeks: 2, weeks: 4 })
  })
  it('"pesada" en 2 sesiones de la misma semana también cuenta (sin pump bajo)', () => {
    const two = (w: number, sets: number) => [sess(w, sets, { pump: 2, work: 3 }), { ...sess(w, sets, { pump: 2, work: 3 }), date: new Date(Date.UTC(2026, 9, 7 + 7 * w)).toISOString().slice(0, 10) }]
    expect(c([sess(0, 8, ok), sess(1, 9, ok), ...two(2, 6), ...two(3, 7)], [6, 14])).toMatchObject({ ceiling: 11, overWeeks: 2 })
  })
  it('una sola semana pesada con pump normal no alcanza', () => {
    expect(c([sess(0, 8, ok), sess(1, 9, ok), sess(2, 12, { pump: 2, work: 3 }), sess(3, 13, { pump: 2, work: 3 })])).toBeNull()
  })
  it('hace falta evidencia: 4 semanas con datos y al menos 2 pasadas', () => {
    expect(c([sess(0, 8, ok), sess(1, 12, heavy), sess(2, 13, heavy)])).toBeNull() // 3 semanas
    expect(c([sess(0, 8, ok), sess(1, 9, ok), sess(2, 10, ok), sess(3, 13, heavy)], [6, 14])).toBeNull() // 1 pasada
    expect(c([sess(0, 12, heavy), sess(1, 13, heavy), sess(2, 14, heavy), sess(3, 15, heavy)])).toBeNull() // ninguna normal para comparar
  })
  it('si las pasadas no fueron las de más series, no se le echa la culpa al volumen', () => {
    expect(c([sess(0, 12, ok), sess(1, 13, ok), sess(2, 8, heavy), sess(3, 9, heavy)])).toBeNull()
  })
  it('no baja del mínimo del rango y no propone si ya está dentro del máximo', () => {
    expect(c([sess(0, 4, ok), sess(1, 5, ok), sess(2, 6, heavy), sess(3, 7, heavy)])).toMatchObject({ ceiling: 6 })
    expect(c([sess(0, 8, ok), sess(1, 9, ok), sess(2, 12, heavy), sess(3, 13, heavy)], [6, 11])).toBeNull()
  })
  it('ignora deload, vuelta tras pausa y sesiones sin terminar', () => {
    const base = [sess(0, 8, ok), sess(1, 9, ok), sess(2, 12, heavy), sess(3, 13, heavy)]
    const extra = [sess(4, 3, heavy, { deload: true }), sess(5, 3, heavy, { comebackDays: 20 }), sess(6, 3, heavy, { status: 'in_progress' })]
    expect(c([...base, ...extra])).toMatchObject({ ceiling: 11, overWeeks: 2, weeks: 4 })
  })
  it('con el mismo volumen en semanas pasadas y normales no hay techo', () => {
    expect(c([sess(0, 10, ok), sess(1, 10, ok), sess(2, 10, heavy), sess(3, 10, heavy)])).toBeNull()
  })
  it('semanas sin respuesta de carga para ese músculo no cuentan', () => {
    const noWork = sess(1, 9, { pump: 2 })
    expect(c([sess(0, 8, ok), noWork, sess(2, 12, heavy), sess(3, 13, heavy)])).toBeNull() // solo 3 semanas con datos
  })
})
