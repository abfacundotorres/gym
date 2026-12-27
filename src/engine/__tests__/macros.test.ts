import { describe, expect, it } from 'vitest'
import { bmi, bmiBand, estimatedSpend, GOAL_PHASE, goalsFor, kcalFloor, macrosFor, measuredSpend, NUTRI_GOALS, parseHeight, restingKcal, startingGoal, usualWeight } from '../macros'
import { KCAL_PER_KG, kcalAdjustment, proteinTarget } from '../nutrition'
import type { BodyProfile } from '../types'

const P: BodyProfile = { heightCm: 180, birthYear: 1996, sex: 'm', activity: 'low' }
const plan = (goal: (typeof NUTRI_GOALS)[number], kg = 80, p = P, age = 30) =>
  macrosFor(goal, { kg, heightCm: p.heightCm, spend: estimatedSpend(kg, p, age, 3), floor: kcalFloor(restingKcal(kg, p, age), p.sex) })

describe('macros por objetivo (D-139)', () => {
  it('altura en cm o en metros', () => {
    expect(['178', '1,78', '1.78', ' 180 '].map(parseHeight)).toEqual([178, 178, 178, 180])
    expect(['', 'x', '90', '260', '1,1', '17,8'].map(parseHeight)).toEqual([null, null, null, null, null, null])
  })
  it('IMC, franja y peso habitual para la altura', () => {
    expect(bmi(81, 180)).toBeCloseTo(25)
    expect([18.4, 18.5, 24.9, 25, 29.9, 30].map(bmiBand)).toEqual(['low', 'normal', 'normal', 'high', 'high', 'very_high'])
    expect(usualWeight(180)).toEqual([60, 81])
  })
  it('gasto en reposo por Mifflin-St Jeor; sin sexo, el punto medio', () => {
    expect(restingKcal(80, P, 30)).toBe(1780)
    expect(restingKcal(80, { ...P, sex: 'f' }, 30)).toBe(1614)
    expect(restingKcal(80, { heightCm: 180 }, 30)).toBe(1697)
    expect(estimatedSpend(80, P, 30, 3)).toBeCloseTo(1780 * 1.42)
  })
  it('cada objetivo, con números a mano', () => {
    // gasto 2527,6
    expect(plan('maintain')).toEqual({ goal: 'maintain', kcal: 2550, protein: 130, fat: 70, carbs: 350, fiber: 35, floored: false })
    expect(plan('muscle')).toMatchObject({ kcal: 2800, protein: 145, fat: 70 })
    expect(plan('fat')).toMatchObject({ kcal: 2000, protein: 175, fat: 65, floored: false })
    expect(plan('recomp')).toMatchObject({ kcal: 2550, protein: 160 })
  })
  it('los gramos cierran con las calorías y la proteína cae en el rango de la pantalla de Peso', () => {
    for (const sex of ['m', 'f', undefined] as const) for (const kg of [50, 65, 80, 110, 150]) for (const heightCm of [155, 175, 195]) for (const age of [18, 40, 75]) for (const g of NUTRI_GOALS) {
      const m = plan(g, kg, { heightCm, birthYear: 0, activity: 'low', ...(sex ? { sex } : {}) }, age)
      expect(Math.abs(m.protein * 4 + m.fat * 9 + m.carbs * 4 - m.kcal), JSON.stringify([sex, kg, heightCm, age, g])).toBeLessThanOrEqual(10)
      expect(m.carbs).toBeGreaterThanOrEqual(50)
      if (bmi(kg, heightCm) <= 30 && g !== 'recomp') {
        const [lo, hi] = proteinTarget(kg, g === 'fat' ? 'cut' : undefined)
        expect(m.protein).toBeGreaterThanOrEqual(lo)
        expect(m.protein).toBeLessThanOrEqual(hi)
      }
    }
  })
  it('piso de calorías: ni menos del reposo ni menos de 1500 (1200 en mujeres), solo al recortar', () => {
    expect([kcalFloor(1300, 'm'), kcalFloor(1100, 'f'), kcalFloor(1300, undefined), kcalFloor(1610, 'f')]).toEqual([1500, 1200, 1500, 1650])
    const i = { kg: 55, heightCm: 160, spend: 1600, floor: 1500 }
    expect(macrosFor('fat', i)).toMatchObject({ kcal: 1500, floored: true })
    expect(macrosFor('maintain', { ...i, spend: 1400 })).toMatchObject({ kcal: 1400, floored: false })
  })
  it('por encima de IMC 30, la proteína no sigue subiendo con el peso', () => {
    expect(plan('fat', 97.2).protein).toBe(plan('fat', 140).protein)
  })
  it('con peso bajo para la altura no ofrece recortar', () => {
    expect(goalsFor(19.9)).toEqual(['muscle', 'recomp', 'maintain'])
    expect(goalsFor(20)).toEqual([...NUTRI_GOALS])
    expect(startingGoal('cut', 19)).toBe('maintain')
    expect([startingGoal('bulk', 24), startingGoal('cut', 24), startingGoal(undefined, 19), startingGoal(undefined, 22), startingGoal(undefined, 27)]).toEqual(['muscle', 'fat', 'muscle', 'maintain', 'recomp'])
  })
  it('seguir los macros de un objetivo no dispara el ajuste de calorías de su fase (D-140)', () => {
    for (const activity of ['low', 'mid', 'high'] as const) for (const kg of [65, 80, 95]) for (const g of NUTRI_GOALS) {
      const p = { ...P, activity }
      const rate = ((plan(g, kg, p).kcal - estimatedSpend(kg, p, 30, 3)) * 7) / KCAL_PER_KG
      expect(kcalAdjustment(GOAL_PHASE[g], rate, kg), JSON.stringify([activity, kg, g, rate])).toBe(0)
    }
  })
  it('gasto real: lo que comés menos lo que cambió el peso; si no cierra, no se usa', () => {
    expect(measuredSpend(2800, 0.5, 2500)).toBe(2250)
    expect(measuredSpend(2000, -0.5, 2500)).toBe(2550)
    expect(measuredSpend(1200, 0, 2500)).toBeNull()
  })
})
