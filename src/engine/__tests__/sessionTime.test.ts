import { describe, expect, it } from 'vitest'
import { activeMinutes } from '../sessionTime'
import type { SessionItem } from '../types'

const M = 60_000
const T0 = 1_000_000_000_000
const item = (...doneAt: number[]) =>
  ({ exerciseId: 'x', sets: doneAt.map((d, i) => ({ id: String(i), doneAt: d })) }) as unknown as SessionItem

describe('activeMinutes', () => {
  it('null sin inicio', () => {
    expect(activeMinutes({ items: [] } as never, T0)).toBeNull()
  })
  it('suma tramos normales', () => {
    const s = { startedAt: T0, finishedAt: T0 + 30 * M, items: [item(T0 + 10 * M, T0 + 20 * M)] }
    expect(activeMinutes(s)).toBe(30)
  })
  it('limita cada pausa a 15 min', () => {
    const s = { startedAt: T0, finishedAt: T0 + 600 * M, items: [item(T0 + 10 * M, T0 + 300 * M)] }
    // 10 + 15 (tope) + 15 (tope hasta el fin)
    expect(activeMinutes(s)).toBe(40)
  })
  it('exactamente 15 min cuenta entero y 16 se recorta', () => {
    expect(activeMinutes({ startedAt: T0, finishedAt: T0 + 15 * M, items: [item(T0 + 15 * M)] })).toBe(15)
    expect(activeMinutes({ startedAt: T0, finishedAt: T0 + 16 * M, items: [item(T0 + 16 * M)] })).toBe(15)
  })
  it('sesión en curso usa now', () => {
    expect(activeMinutes({ startedAt: T0, items: [item(T0 + 5 * M)] }, T0 + 12 * M)).toBe(12)
  })
  it('sin series: diferencia simple, con tope no (sin marcas)', () => {
    expect(activeMinutes({ startedAt: T0, finishedAt: T0 + 30 * M, items: [] })).toBe(30)
    expect(activeMinutes({ startedAt: T0, items: [] }, T0 - M)).toBe(0)
    expect(activeMinutes({ startedAt: T0, items: [] })).toBeNull()
  })
  it('ordena las series y ignora las sin hora', () => {
    const s = { startedAt: T0, finishedAt: T0 + 20 * M, items: [item(T0 + 20 * M), { exerciseId: 'y', sets: [{ id: 'z' }] } as unknown as SessionItem, item(T0 + 10 * M)] }
    expect(activeMinutes(s)).toBe(20)
  })
  it('una serie con hora anterior al inicio no resta', () => {
    expect(activeMinutes({ startedAt: T0 + 10 * M, finishedAt: T0 + 20 * M, items: [item(T0)] })).toBe(15)
  })
})
