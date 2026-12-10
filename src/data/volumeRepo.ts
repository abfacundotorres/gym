import type { Muscle } from '../engine/types'
import { getSettings } from './backup'
import { SETTINGS_KEY, type GymDB } from './db'

/** Cambia el máximo del rango semanal de series de un músculo (nunca por debajo del mínimo). */
export async function setVolumeMax(db: GymDB, muscle: Muscle, max: number): Promise<void> {
  const s = await getSettings(db)
  const [lo, hi] = s.volumeTarget[muscle]
  if (!Number.isFinite(max) || max < lo || max === hi) return
  await db.settings.put({ key: SETTINGS_KEY, value: { ...s, volumeTarget: { ...s.volumeTarget, [muscle]: [lo, max] } } })
}
