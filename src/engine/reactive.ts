import { exposureMetrics } from './e1rm'
import { RIR_HARD_GAP, rirGap } from './effort'
import { factorEffect } from './factors'
import { exposuresOf } from './history'
import type { Exercise, Session } from './types'
import { validSets } from './validity'

/**
 * Señales de fatiga que se van juntando dentro del bloque (D-111). Cada una, sola, es ruido (una mala noche, una sesión dura); si se
 * juntan 2 o más, el deload sugerido se adelanta (con tu OK: la tarjeta de Hoy ya existente, "Ahora no" o "Deload esta semana"). Criterio
 * mío, sin validar. Mira las últimas sesiones terminadas de acumulación (sin deload ni vueltas tras una pausa).
 */
export type ReactiveSignal = 'effort' | 'off_days' | 'sore' | 'reps_drop'

export const REACTIVE_MIN_SIGNALS = 2
/** Ventana de sesiones y mínimo para decir algo. */
export const REACTIVE_WINDOW = 6
export const REACTIVE_MIN_SESSIONS = 4
/** effort: respuestas de RIR con meta (mínimo) y qué parte terminó 2 o más reservas por debajo de la meta. */
export const EFFORT_MIN_ANSWERS = 6
export const EFFORT_SHARE = 0.4
/** off_days: en las últimas 4 sesiones, a duras penas o con un factor que frena. */
export const OFF_RECENT = 4
export const OFF_MIN = 2
/** sore: en las últimas 3 sesiones, con agujetas "bastante" o "mucho" en algún músculo. */
export const SORE_RECENT = 3
export const SORE_MIN = 2
/** reps_drop: ejercicios con al menos 3 exposiciones al mismo peso donde las reps bajaron seguido, y qué parte de los evaluables. */
export const DROP_MIN_EVALUATED = 3
export const DROP_SHARE = 0.3

export const REACTIVE_TEXT: Record<ReactiveSignal, string> = {
  effort: 'Venís terminando las series mucho más cerca del fallo que la meta.',
  off_days: 'Varias de las últimas sesiones llegaste a duras penas o con un factor que frena.',
  sore: 'Venís con agujetas fuertes antes de entrenar.',
  reps_drop: 'En varios ejercicios las reps vienen bajando con el mismo peso.',
}

const recent = (sessions: Session[], n: number) => sessions.slice(-n)

export function reactiveSignals(
  sessions: Session[],
  planExerciseIds: string[],
  exercises: Map<string, Exercise>,
  kgPerBrick: number,
): ReactiveSignal[] {
  const base = sessions
    .filter((s) => s.status === 'finished' && !s.deload && s.comebackDays == null)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.startedAt ?? 0) - (b.startedAt ?? 0)))
  const win = recent(base, REACTIVE_WINDOW)
  if (win.length < REACTIVE_MIN_SESSIONS) return []
  const out: ReactiveSignal[] = []

  const gaps = win.flatMap((s) => s.items.flatMap((it) => {
    if (it.skipped) return []
    const last = validSets(it).at(-1)?.set.rir
    const g = rirGap(last, it.targetRir ?? s.targetRir)
    return g == null ? [] : [g]
  }))
  if (gaps.length >= EFFORT_MIN_ANSWERS && gaps.filter((g) => g <= RIR_HARD_GAP).length / gaps.length >= EFFORT_SHARE) out.push('effort')

  if (recent(win, OFF_RECENT).filter((s) => s.offDay || factorEffect(s.factors).hold).length >= OFF_MIN) out.push('off_days')

  if (recent(win, SORE_RECENT).filter((s) => Object.values(s.soreness ?? {}).some((v) => v >= 2)).length >= SORE_MIN) out.push('sore')

  const ids = [...new Set(planExerciseIds)].filter((id) => exercises.get(id) && !exercises.get(id)!.cardio)
  let evaluated = 0
  let dropping = 0
  for (const id of ids) {
    const ex = exercises.get(id)!
    const last3 = exposuresOf(win, id).slice(-3)
    if (last3.length < 3) continue
    const m = last3.map((e) => exposureMetrics(ex, e.item, e.date, e.sessionId, kgPerBrick))
    if (m.some((x) => x.workingWeight == null) || new Set(m.map((x) => x.workingWeight)).size !== 1) continue
    evaluated++
    if (m[0]!.repsAtWorking > m[1]!.repsAtWorking && m[1]!.repsAtWorking > m[2]!.repsAtWorking) dropping++
  }
  if (evaluated >= DROP_MIN_EVALUATED && dropping / evaluated >= DROP_SHARE) out.push('reps_drop')
  return out
}
