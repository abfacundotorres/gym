import { daysOff } from './comeback'
import type { ISODate } from './dates'
import { mesocycleWeek, pausedWeeks } from './periodization'
import type { Mesocycle, Session } from './types'

/**
 * Reinicio del bloque tras una pausa larga (D-99). Tras RESTART_MIN_DAYS días sin entrenar a mitad de un bloque, seguir "donde iba"
 * (por ejemplo en la semana 4, con meta de 1 en reserva y el deload encima) ya no tiene sentido: se perdió adaptación. Se ofrece abrir
 * un bloque nuevo desde esta semana. Es una oferta, no pasa sola. Criterio mío, sin validar; el 21 coincide con el segundo escalón de la vuelta (D-74).
 */
export const RESTART_MIN_DAYS = 21

export interface RestartOffer {
  days: number
  /** Semana del bloque en que se iba (sin contar las pausadas). */
  week: number
}

export function restartOffer(meso: Mesocycle | undefined, sessions: Pick<Session, 'date' | 'status'>[], today: ISODate): RestartOffer | null {
  if (!meso || meso.status !== 'active') return null
  const days = daysOff(sessions, today)
  if (days == null || days < RESTART_MIN_DAYS) return null
  const week = mesocycleWeek(meso, today, pausedWeeks(meso, sessions, today))
  // Solo a mitad de la acumulación: en el deload o fuera del bloque ya manda el cierre.
  if (!week || week.isDeload) return null
  // La última sesión tiene que ser de este bloque: si es anterior, el bloque recién empezó después de la pausa.
  const last = sessions.filter((s) => s.status === 'finished').reduce<ISODate | null>((a, s) => (a == null || s.date > a ? s.date : a), null)
  if (last == null || last < meso.startDate) return null
  return { days, week: week.week }
}
