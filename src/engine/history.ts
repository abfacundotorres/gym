import { isLowDay } from './lowDay'
import { soreExcluded } from './soreness'
import type { Session, SessionItem } from './types'

export interface ExerciseExposure {
  date: string
  sessionId: string
  item: SessionItem
  /** Hora de inicio de la sesión (ms), para ordenar sesiones del mismo día. */
  at?: number
  /** RIR objetivo que tenía esa sesión (D-91). */
  targetRir?: number
  /** Se hizo en un día flojo (D-136). */
  low?: boolean
}

/**
 * Exposiciones de una variante, de la más vieja a la más nueva (sin salteadas ni vacías).
 * Las sesiones de deload y las de vuelta tras una pausa, y los ejercicios que se hicieron con agujetas de 2 o más (D-90), se omiten salvo `includeDeload`: no son base de progresión, PRs ni tendencias (D-29, D-74).
 */
export function exposuresOf(sessions: Session[], exerciseId: string, opts: { before?: string; excludeSessionId?: string; includeDeload?: boolean } = {}): ExerciseExposure[] {
  const out: ExerciseExposure[] = []
  for (const s of sessions) {
    if (s.id === opts.excludeSessionId) continue
    if ((s.deload || s.comebackDays != null) && !opts.includeDeload) continue
    if (opts.before && s.date > opts.before) continue
    for (const item of s.items) {
      if (soreExcluded(item.sore) && !opts.includeDeload) continue
      if (item.exerciseId === exerciseId && !item.skipped && item.sets.length) out.push({ date: s.date, sessionId: s.id, item, at: s.startedAt ?? 0, ...(isLowDay(s) ? { low: true } : {}), ...((item.targetRir ?? s.targetRir) != null ? { targetRir: (item.targetRir ?? s.targetRir)! } : {}) })
    }
  }
  return out.sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? -1 : 1) : (a.at ?? 0) !== (b.at ?? 0) ? (a.at ?? 0) - (b.at ?? 0) : a.sessionId < b.sessionId ? -1 : 1,
  )
}
