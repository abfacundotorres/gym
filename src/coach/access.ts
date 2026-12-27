import type { Link } from './link'

/** Reglas de corte por falta de pago (C-03). Días a criterio mío, sin validar. */
const DAY = 86_400_000
/** Después del vencimiento todo sigue andando estos días, con aviso al entrenador. */
export const GRACE_DAYS = 7
/** Cuánto puede entrenar un alumno sin que su celular hable con el servidor. */
export const LEASE_DAYS = 14

export interface Account { active: boolean; paidUntil: number | null }
/** Último instante en que la cuenta sirve; null = no vence. */
export const cutoff = (a: Account): number | null => (a.paidUntil == null ? null : a.paidUntil + GRACE_DAYS * DAY)

export function accountState(a: Account, now: number): 'ok' | 'grace' | 'blocked' {
  const end = cutoff(a)
  if (!a.active || (end != null && now > end)) return 'blocked'
  return a.paidUntil != null && now > a.paidUntil ? 'grace' : 'ok'
}

/** Permiso que se lleva el celular del alumno: vale sin internet hasta esa fecha, nunca más allá del corte de la cuenta. */
export function lease(a: Account, now: number): { active: boolean; until: number } {
  if (accountState(a, now) === 'blocked') return { active: false, until: 0 }
  return { active: true, until: Math.min(now + LEASE_DAYS * DAY, cutoff(a) ?? Infinity) }
}

export type Block = 'no-link' | 'account' | 'offline' | 'unpaid'
/**
 * ¿Puede empezar una sesión? null = sí. Solo se frena empezar: terminar la que está en curso, ver el historial y exportar siguen siempre.
 * `solo` = versión sin entrenador obligatorio.
 */
export function trainBlock(link: Pick<Link, 'role' | 'trainUntil' | 'coachActive'> | null, now: number, solo: boolean): Block | null {
  if (!link) return solo ? null : 'no-link'
  if (link.role === 'trainer') return null
  if (link.coachActive === false) return 'account'
  return now > (link.trainUntil ?? 0) ? 'offline' : null
}
