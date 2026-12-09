import { describe, expect, it } from 'vitest'
import { rampVolumeTarget } from '../volume'

describe('rampa del volumen objetivo dentro del bloque (D-104)', () => {
  it('desliza el rango del piso hacia el techo: semana 1 [piso, mitad], última [mitad, techo]', () => {
    const r = (w: number) => rampVolumeTarget([6, 12], w, 5)
    expect(r(1)).toEqual([6, 9])
    expect(r(3)).toEqual([7.5, 10.5])
    expect(r(5)).toEqual([9, 12])
  })
  it('es monótona: ni el piso ni el techo bajan de una semana a la siguiente', () => {
    const rs = [1, 2, 3, 4, 5].map((w) => rampVolumeTarget([8, 20], w, 5))
    for (let i = 1; i < rs.length; i++) {
      expect(rs[i]![0]).toBeGreaterThanOrEqual(rs[i - 1]![0])
      expect(rs[i]![1]).toBeGreaterThanOrEqual(rs[i - 1]![1])
    }
  })
  it('redondea a medias series', () => {
    expect(rampVolumeTarget([5, 10], 2, 4)).toEqual([6, 8.5])
  })
  it('con un bloque corto (4 semanas, como en cut) también llega al techo', () => {
    expect(rampVolumeTarget([6, 12], 4, 4)).toEqual([9, 12])
    expect(rampVolumeTarget([6, 12], 1, 4)).toEqual([6, 9])
  })
  it('no toca el rango con una sola semana de acumulación ni fuera del bloque (deload o semana 0)', () => {
    expect(rampVolumeTarget([6, 12], 1, 1)).toEqual([6, 12])
    expect(rampVolumeTarget([6, 12], 6, 5)).toEqual([6, 12])
    expect(rampVolumeTarget([6, 12], 0, 5)).toEqual([6, 12])
  })
})
