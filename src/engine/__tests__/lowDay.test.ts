import { describe, expect, it } from 'vitest'
import { todaysRecommendation } from '../../features/session/recommendation'
import { evaluateSuggestions } from '../calibration'
import { exposuresOf } from '../history'
import { isLowDay, recommendFromNormal } from '../lowDay'
import type { Exercise, Session } from '../types'
import { explainRecommendation } from '../why'

const ex = { id: 'x', name: 'x', family: 'f', unit: 'total', primary: ['chest'], secondary: [], range: [8, 12], increment: 5, restSec: 60, warmup: 'none' } as unknown as Exercise
const LOW = { offDay: true }
const S = (date: string, weight: number, extra: Partial<Session> = {}, reps = 10, pain?: 'molestia' | 'dolor') => ({
  id: date, date, planDayId: 'p', mesocycleId: null, note: '', status: 'finished', source: 'app', exerciseIds: ['x'],
  items: [{ exerciseId: 'x', sets: [0, 1, 2].map((i) => ({ id: `${date}${i}`, type: 'W', weight, reps })), ...(pain ? { pain } : {}) }], ...extra,
}) as unknown as Session
const rec = (h: Session[], date: string, today: Partial<Session> = {}, sore?: 1 | 2 | 3) =>
  todaysRecommendation(ex, { id: 'hoy', date, ...today } as Session, { exerciseId: 'x', sets: 3, alt: [] }, h, 4.2, undefined, sore).rec

describe('un día flojo no baja el peso de referencia (D-136)', () => {
  it('qué cuenta como día flojo', () => {
    expect(isLowDay({ offDay: true })).toBe(true)
    expect(isLowDay({ readiness: { sleep: 2, energy: 2 } })).toBe(true)
    expect(isLowDay({ factors: ['slept_badly'] })).toBe(true)
    expect(isLowDay({ factors: ['heat'], readiness: { sleep: 3, energy: 3 } })).toBe(false)
  })
  const h = [S('2026-12-15', 100), S('2026-12-22', 60, LOW)]
  it('parte de la última normal y sigue la progresión', () => {
    expect(rec(h, '2026-12-29')).toMatchObject({ status: 'same', weight: 100, targets: [11, 11, 11], basedOn: '2026-12-15', skippedLow: { date: '2026-12-22' } })
  })
  it('con el mismo peso o más, el día flojo cuenta como siempre', () => {
    expect(rec([h[0]!, S('2026-12-22', 100, LOW, 9)], '2026-12-29')).toMatchObject({ weight: 100, targets: [10, 10, 10], basedOn: '2026-12-22' })
  })
  it('si bajaste en un día normal, vale el peso nuevo', () => {
    expect(rec([h[0]!, S('2026-12-22', 60)], '2026-12-29')).toMatchObject({ weight: 60 })
  })
  it('si hoy también es flojo, o en deload, se parte de lo último', () => {
    const today = rec(h, '2026-12-29', LOW)
    expect(today).toMatchObject({ weight: 60, held: true })
    expect(today.skippedLow).toBeUndefined()
    expect(rec(h, '2026-12-29', { deload: true }).weight).toBe(55)
  })
  it('con pocas agujetas hoy: el peso normal, sin subir', () => {
    expect(rec(h, '2026-12-29', {}, 1)).toMatchObject({ weight: 100, targets: [10, 10, 10], held: true })
  })
  it('molestia o dolor en el día flojo: manda esa regla', () => {
    expect(rec([h[0]!, S('2026-12-22', 60, LOW, 10, 'dolor')], '2026-12-29')).toMatchObject({ weight: 55, pain: 'dolor' })
  })
  it('hasta 28 días desde la normal, su peso; después, 10 % menos; pasados 56, lo último', () => {
    expect(rec(h, '2027-01-12').weight).toBe(100)
    expect(rec(h, '2027-01-13')).toMatchObject({ status: 'same', weight: 90, targets: [10, 10, 10], skippedLow: { eased: true } })
    expect(rec(h, '2027-02-09').weight).toBe(90)
    expect(rec(h, '2027-02-10').weight).toBe(60)
  })
  it('arrancar más abajo no sube nunca, aunque hubieras llegado al tope, ni baja del peso del día flojo', () => {
    expect(rec([S('2026-12-15', 100, {}, 12), h[1]!], '2027-01-20')).toMatchObject({ weight: 90, targets: [12, 12, 12] })
    expect(rec([h[0]!, S('2026-12-22', 95, LOW)], '2027-01-20').weight).toBe(95)
  })
  it('dos o tres flojas seguidas se saltean; cuatro ya son tu peso', () => {
    const lows = [18, 20, 22, 24].map((d) => S(`2026-12-${d}`, 60, LOW))
    expect(rec([h[0]!, ...lows.slice(0, 3)], '2026-12-29').weight).toBe(100)
    expect(rec([h[0]!, ...lows], '2026-12-29').weight).toBe(60)
  })
  it('sin una sesión normal antes, no cambia nada', () => {
    expect(rec([h[1]!], '2026-12-29').weight).toBe(60)
  })
  it('se explica', () => {
    const why = (r: ReturnType<typeof rec>) => explainRecommendation({ rec: r, range: [8, 12], increment: 5, deload: false, light: false, comebackDays: null, holdReason: null }).join(' ')
    expect(why(rec(h, '2026-12-29'))).toContain('22/12 fue un día flojo')
    expect(why(rec(h, '2027-01-20'))).toContain('10 % más abajo')
  })
  it('la calibración compara contra la misma sugerencia', () => {
    const e = evaluateSuggestions(ex, exposuresOf([...h, S('2026-12-29', 100)], 'x'), { sets: 3, kgPerBrick: 4.2 })
    expect(e.at(-1)).toMatchObject({ suggested: 100, kind: 'followed' })
  })
  it('recommendFromNormal sin días flojos es recommend', () => {
    expect(recommendFromNormal(ex, 3, exposuresOf([h[0]!], 'x'), { kgPerBrick: 4.2, today: '2026-12-29' }).skippedLow).toBeUndefined()
  })
})
