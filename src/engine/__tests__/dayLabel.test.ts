import { describe, expect, it } from 'vitest'
import { dayLabel } from '../dayLabel'

const days = [
  { id: 'c', name: 'Jueves: Full body', weekday: 4 },
  { id: 'a', name: 'Lunes: Torso', weekday: 1 },
  { id: 'b', name: 'Martes: Pierna A', weekday: 2 },
]

describe('dayLabel', () => {
  it('numera por día de la semana, no por el orden de la lista', () => {
    expect(dayLabel(days[1]!, days)).toBe('Entrenamiento 1 (Torso)')
    expect(dayLabel(days[2]!, days)).toBe('Entrenamiento 2 (Pierna A)')
    expect(dayLabel(days[0]!, days)).toBe('Entrenamiento 3 (Full body)')
  })
  it('sin "Día:" usa el nombre entero, y si el día no está en la lista deja el nombre', () => {
    expect(dayLabel({ id: 'x', name: 'Brazos' }, [{ id: 'x', name: 'Brazos', weekday: 5 }])).toBe('Entrenamiento 1 (Brazos)')
    expect(dayLabel({ id: 'z', name: 'Otro' }, days)).toBe('Otro')
  })
})
