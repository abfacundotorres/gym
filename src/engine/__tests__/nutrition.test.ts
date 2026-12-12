import { describe, expect, it } from 'vitest'
import { kcalAdjustment, proteinTarget, targetPct } from '../nutrition'

describe('proteinTarget', () => {
  it('bulk y mantenimiento 1,6–2,2 g/kg; cut 2,0–2,4; redondeo a 5', () => {
    expect(proteinTarget(80, 'bulk')).toEqual([130, 175])
    expect(proteinTarget(80, 'maintain')).toEqual([130, 175])
    expect(proteinTarget(80, undefined)).toEqual([130, 175])
    expect(proteinTarget(80, 'cut')).toEqual([160, 190])
    expect(proteinTarget(83, 'bulk')).toEqual([135, 185])
  })
})

describe('targetPct', () => {
  it('centro del rango de la fase', () => {
    expect(targetPct('bulk')).toBeCloseTo(0.3)
    expect(targetPct('cut')).toBeCloseTo(-0.625)
    expect(targetPct('maintain')).toBeCloseTo(0)
  })
})

describe('kcalAdjustment', () => {
  it('dentro del ritmo esperado no propone nada', () => {
    expect(kcalAdjustment('bulk', 0.25, 80)).toBe(0) // 0,31 %/sem
    expect(kcalAdjustment('cut', -0.5, 80)).toBe(0)
    expect(kcalAdjustment('maintain', 0.1, 80)).toBe(0)
  })
  it('bulk que no sube: suma', () => {
    // quiere 0,24 kg/sem, sube 0 → 0,24*7700/7 = 264 → 250
    expect(kcalAdjustment('bulk', 0, 80)).toBe(250)
  })
  it('bulk que sube demasiado: resta', () => {
    // 0,6 kg/sem = 0,75 % (>0,5): quiere 0,24 → −0,36*1100 = −396 → tope −300
    expect(kcalAdjustment('bulk', 0.6, 80)).toBe(-300)
  })
  it('cut que baja poco o sube: resta', () => {
    // quiere −0,5 kg/sem; hoy −0,1 (−0,125 %, fuera del rango) → −0,4*1100 = −440 → −300
    expect(kcalAdjustment('cut', -0.1, 80)).toBe(-300)
    expect(kcalAdjustment('cut', 0.1, 80)).toBe(-300) // sube: quiere −0,5
  })
  it('cut que baja demasiado: suma', () => {
    expect(kcalAdjustment('cut', -1.2, 80)).toBe(300) // −1,5 %: quiere −0,5 → +0,7*1100 = 770 → tope
  })
  it('mantenimiento que se corre: vuelve hacia 0', () => {
    expect(kcalAdjustment('maintain', 0.4, 80)).toBe(-300) // 0,5 %: −0,4*1100 = −440 → tope
    expect(kcalAdjustment('maintain', -0.3, 80)).toBe(300) // +330 → tope 300
  })
  it('desvío chico (menos de 100 kcal) no propone', () => {
    // bulk 82 kg, sube 0,04 kg/sem (0,05 %: fuera del rango). quiere 0,246 → 0,206*1100 = 227 → propone
    expect(kcalAdjustment('bulk', 0.04, 82)).toBe(250)
    // maintain 60 kg, 0,2 kg/sem = 0,33 %: quiere 0 → −0,2*1100 = −220 → −200
    expect(kcalAdjustment('maintain', 0.2, 60)).toBe(-200)
    expect(kcalAdjustment('maintain', 0.091, 60)).toBe(-100) // justo en el mínimo
    // maintain 30 kg, 0,06 kg/sem = 0,2 %: −0,06*1100 = −66 → 0
    expect(kcalAdjustment('maintain', 0.06, 30)).toBe(0)
  })
})
