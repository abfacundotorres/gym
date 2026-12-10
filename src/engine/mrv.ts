import type { ISODate } from './dates'
import { weekStart } from './dates'
import { volumeByMuscle } from './volume'
import type { Exercise, Muscle, Session } from './types'

/**
 * Techo de volumen personal (D-108). El volumen máximo que se recupera varía mucho de una persona a otra y el rango de Ajustes es
 * genérico. Con lo que respondés al terminar cada sesión (D-92), una semana cuenta como **pasada de rosca** para un músculo cuando
 * la carga fue "pesada" en 2 o más sesiones, o "pesada" con "poco" pump en una. Si eso pasó en 2 o más semanas de 4 o más con datos,
 * y fueron las de más series que las otras, el techo probable es **una serie por debajo de la menor de esas semanas**. Criterio mío,
 * sin validar: el cansancio también depende del sueño, la comida y el resto de la semana.
 */
export const MRV_MIN_WEEKS = 4
export const MRV_MIN_OVER = 2

export interface MuscleCeiling { muscle: Muscle; ceiling: number; overWeeks: number; weeks: number }

interface WeekRow { vol: number; over: boolean }

function weekRows(muscle: Muscle, sessions: Session[], exercises: Map<string, Exercise>): WeekRow[] {
  const byWeek = new Map<ISODate, Session[]>()
  for (const s of sessions) {
    if (s.status !== 'finished' || s.deload || s.comebackDays != null) continue
    byWeek.set(weekStart(s.date), [...(byWeek.get(weekStart(s.date)) ?? []), s])
  }
  const rows: WeekRow[] = []
  for (const group of byWeek.values()) {
    const fbs = group.flatMap((s) => (s.feedback?.[muscle] ? [s.feedback[muscle]!] : []))
    if (!fbs.some((f) => f.work != null)) continue
    const heavy = fbs.filter((f) => f.work === 3).length
    const heavyFlat = fbs.filter((f) => f.work === 3 && f.pump === 1).length
    const vol = volumeByMuscle(group.flatMap((s) => s.items), exercises)[muscle]?.total ?? 0
    rows.push({ vol, over: heavy >= 2 || heavyFlat >= 1 })
  }
  return rows
}

/** Techo de series semanales de un músculo si hay evidencia; null si no. `range` es el rango de Ajustes: el techo nunca baja del mínimo. */
export function muscleCeiling(muscle: Muscle, sessions: Session[], exercises: Map<string, Exercise>, range: [number, number]): MuscleCeiling | null {
  const rows = weekRows(muscle, sessions, exercises)
  const over = rows.filter((r) => r.over)
  const ok = rows.filter((r) => !r.over)
  if (rows.length < MRV_MIN_WEEKS || over.length < MRV_MIN_OVER || !ok.length) return null
  const mean = (rs: WeekRow[]) => rs.reduce((a, r) => a + r.vol, 0) / rs.length
  if (mean(over) <= mean(ok)) return null // no fue por volumen: no se le echa la culpa
  const ceiling = Math.max(range[0], Math.round((Math.min(...over.map((r) => r.vol)) - 1) * 2) / 2)
  return ceiling < range[1] ? { muscle, ceiling, overWeeks: over.length, weeks: rows.length } : null
}
