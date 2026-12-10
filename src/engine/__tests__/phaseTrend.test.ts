import { describe, expect, it } from 'vitest'
import { PHASE_CHECK_TEXT, phaseCheck, ratePct, suggestPhase } from '../phaseTrend'

describe('tendencia del peso contra la fase (D-109)', () => {
  it('pasa kg/semana a % del peso', () => {
    expect(ratePct(0.4, 80)).toBeCloseTo(0.5)
    expect(ratePct(-0.8, 80)).toBeCloseTo(-1)
  })
  it('bulk: 0,1 a 0,5 %/sem va bien; más rápido, más lento o al revés se marca', () => {
    expect(phaseCheck('bulk', 0.1)).toBe('on_track')
    expect(phaseCheck('bulk', 0.5)).toBe('on_track')
    expect(phaseCheck('bulk', 0.51)).toBe('too_fast')
    expect(phaseCheck('bulk', 0.09)).toBe('too_slow')
    expect(phaseCheck('bulk', 0)).toBe('too_slow')
    expect(phaseCheck('bulk', -0.01)).toBe('opposite')
  })
  it('cut: −1 a −0,25 %/sem va bien', () => {
    expect(phaseCheck('cut', -0.25)).toBe('on_track')
    expect(phaseCheck('cut', -1)).toBe('on_track')
    expect(phaseCheck('cut', -1.01)).toBe('too_fast')
    expect(phaseCheck('cut', -0.24)).toBe('too_slow')
    expect(phaseCheck('cut', 0)).toBe('too_slow')
    expect(phaseCheck('cut', 0.01)).toBe('opposite')
  })
  it('mantenimiento: ±0,15 %/sem; fuera, deriva', () => {
    expect(phaseCheck('maintain', 0.15)).toBe('on_track')
    expect(phaseCheck('maintain', -0.15)).toBe('on_track')
    expect(phaseCheck('maintain', 0.16)).toBe('drift')
    expect(phaseCheck('maintain', -0.16)).toBe('drift')
  })
  it('hay texto para cada caso que se puede dar', () => {
    for (const [ph, sts] of [['bulk', ['too_fast', 'too_slow', 'opposite']], ['cut', ['too_fast', 'too_slow', 'opposite']], ['maintain', ['drift']]] as const)
      for (const st of sts) expect(PHASE_CHECK_TEXT[ph][st as 'drift']).not.toBe('')
  })
  it('qué fase sugiere el peso', () => {
    expect(suggestPhase(0.15)).toBe('bulk')
    expect(suggestPhase(0.14)).toBe('maintain')
    expect(suggestPhase(-0.24)).toBe('maintain')
    expect(suggestPhase(-0.25)).toBe('cut')
    expect(suggestPhase(0)).toBe('maintain')
  })
})
