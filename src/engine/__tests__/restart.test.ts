import { describe, expect, it } from 'vitest'
import { RESTART_MIN_DAYS, restartOffer } from '../restart'
import type { Mesocycle, Session } from '../types'

const meso: Mesocycle = { id: 'm', startDate: '2026-10-05', accumulationWeeks: 5, deloadWeeks: 1, status: 'active', notes: '' }
const fin = (date: string): Pick<Session, 'date' | 'status'> => ({ date, status: 'finished' })
// Entrenó las semanas 1 y 2 del bloque (5/10 y 12/10); después, nada.
const history = [fin('2026-10-06'), fin('2026-10-13')]

describe('reinicio del bloque tras una pausa larga (D-99)', () => {
  it('constante', () => expect(RESTART_MIN_DAYS).toBe(21))
  it('con 21 días o más sin entrenar a mitad de la acumulación, se ofrece', () => {
    const r = restartOffer(meso, history, '2026-11-03') // 21 días después del 13/10
    expect(r).toMatchObject({ days: 21 })
    expect(r!.week).toBeGreaterThanOrEqual(2)
  })
  it('con 20 días no', () => expect(restartOffer(meso, history, '2026-11-02')).toBeNull())
  it('sin historial, o sin bloque activo, no', () => {
    expect(restartOffer(meso, [], '2026-11-03')).toBeNull()
    expect(restartOffer(undefined, history, '2026-11-03')).toBeNull()
    expect(restartOffer({ ...meso, status: 'finished' }, history, '2026-11-03')).toBeNull()
  })
  it('si la última sesión es anterior al bloque, no hay nada que reiniciar', () => {
    expect(restartOffer({ ...meso, startDate: '2026-11-02' }, history, '2026-11-03')).toBeNull()
  })
  it('con el bloque ya terminado no', () => {
    const todo = ['2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03'].map(fin)
    expect(restartOffer(meso, todo, '2026-12-10')).toBeNull()
  })
  it('en la semana de deload no', () => {
    const d = { ...meso, deloadFrom: '2026-11-02' }
    expect(restartOffer(d, history, '2026-11-03')).toBeNull()
  })
})
