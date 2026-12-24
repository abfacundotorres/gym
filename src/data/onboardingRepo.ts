import { bodyweightId, parseKg } from '../engine/bodyweight'
import { weekStart, type ISODate } from '../engine/dates'
import { starterExercises, starterVolume, type Gear, type Level } from '../engine/onboarding'
import { DISCLAIMER_VERSION, type Phase, type PlanDay } from '../engine/types'
import { getSettings } from './backup'
import { SETTINGS_KEY, type GymDB } from './db'

export interface OnboardingResult { gear: Gear; level: Level; phase: Phase | null; weightText: string; plan: PlanDay[]; /** Cuándo aceptó el aviso de responsabilidad (D-133); sin eso no se guarda. */ acceptedAt: number | null }

/**
 * Guarda el alta (D-132): ejercicios de partida, plan, primer bloque (5 + 1 semanas), objetivo de series y, si lo puso, el peso.
 * Todo o nada, y solo sobre una app vacía: si ya hay ejercicios, plan o sesiones no toca nada y devuelve false.
 */
export async function completeOnboarding(db: GymDB, r: OnboardingResult, today: ISODate): Promise<boolean> {
  if (r.acceptedAt == null) return false
  const disclaimer = { version: DISCLAIMER_VERSION, at: r.acceptedAt }
  if (!r.plan.length || r.plan.some((d) => !d.items.length)) return false
  const settings = await getSettings(db)
  const kg = parseKg(r.weightText)
  return db.transaction('rw', [db.exercises, db.planDays, db.mesocycles, db.sessions, db.settings, db.bodyweights], async () => {
    if ((await db.exercises.count()) + (await db.planDays.count()) + (await db.sessions.count()) > 0) return false
    const start = weekStart(today)
    await db.exercises.bulkAdd(starterExercises(r.gear))
    await db.planDays.bulkAdd(r.plan.map((d, i) => ({ ...d, name: d.name.trim() || `Día ${i + 1}` })))
    await db.mesocycles.put({ id: `meso-${start}`, startDate: start, accumulationWeeks: 5, deloadWeeks: 1, status: 'active', notes: '', ...(r.phase ? { phase: r.phase } : {}) })
    await db.settings.put({ key: SETTINGS_KEY, value: { ...settings, volumeTarget: starterVolume(r.level), disclaimer } })
    if (kg != null) await db.bodyweights.put({ id: bodyweightId(today), date: today, kg })
    return true
  })
}
