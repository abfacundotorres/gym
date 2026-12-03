import type { PlanDay } from './types'

/**
 * Nombre de un día del plan sin atarlo al día de la semana: "Entrenamiento 2 (Pierna A)". El número sale del orden
 * del plan (por día de la semana) y lo que va entre paréntesis, del nombre sin su "Lunes: ". Sirve para elegir qué
 * entrenar cuando hoy no toca nada o querés cambiar de día (D-87).
 */
export function dayLabel(day: Pick<PlanDay, 'id' | 'name'>, days: Pick<PlanDay, 'id' | 'name' | 'weekday'>[]): string {
  const order = [...days].sort((a, b) => a.weekday - b.weekday)
  const n = order.findIndex((d) => d.id === day.id) + 1
  const short = day.name.replace(/^[^:]+:\s*/, '').trim() || day.name
  return n > 0 ? `Entrenamiento ${n} (${short})` : day.name
}
