import { MUSCLES } from '../engine/types'
import type { GymDB } from './db'
import { SETTINGS_KEY } from './db'

const META_KEY = 'migration:volume-d89'

/** Objetivo de series por músculo y semana que traían las instalaciones anteriores (D-89). */
const OLD_DEFAULT: [number, number] = [10, 20]
export const NEW_DEFAULT: [number, number] = [6, 12]

/**
 * D-89: el objetivo por defecto baja de 10-20 a 6-12 series. Una sola vez, y solo si **ningún músculo se tocó** (todos siguen en 10-20):
 * si cambiaste aunque sea uno, se asume que lo pensaste y no se mueve nada. Devuelve si cambió algo. No tira: un fallo acá no
 * puede impedir que la app abra.
 */
export async function migrateVolumeDefault(db: GymDB): Promise<boolean> {
  try {
    if (await db.meta.get(META_KEY)) return false
    const row = await db.settings.get(SETTINGS_KEY)
    let changed = false
    if (row && MUSCLES.every((m) => row.value.volumeTarget?.[m]?.[0] === OLD_DEFAULT[0] && row.value.volumeTarget[m][1] === OLD_DEFAULT[1])) {
      const volumeTarget = { ...row.value.volumeTarget }
      for (const m of MUSCLES) volumeTarget[m] = [...NEW_DEFAULT]
      await db.settings.put({ key: SETTINGS_KEY, value: { ...row.value, volumeTarget } })
      changed = true
    }
    await db.meta.put({ key: META_KEY, value: { at: Date.now(), changed } })
    return changed
  } catch {
    return false
  }
}
