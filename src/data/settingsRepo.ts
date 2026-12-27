import type { BodyProfile } from '../engine/types'
import { type Rules, resolveRules, rulesOverrides } from '../engine/rules'
import { getSettings } from './backup'
import { SETTINGS_KEY, type GymDB } from './db'

/** Guarda las reglas del motor (D-78): solo lo que difiere de los valores por defecto; si todo está por defecto, no queda nada. */
export async function saveRules(db: GymDB, rules: Rules): Promise<void> {
  const current = await getSettings(db)
  const { rules: _old, ...rest } = current
  const overrides = rulesOverrides(resolveRules(rules))
  await db.settings.put({ key: SETTINGS_KEY, value: Object.keys(overrides).length ? { ...rest, rules: overrides } : rest })
}

/** Guarda las calorías diarias actuales (D-117) y desde qué día rigen; null las borra. */
export async function saveNutrition(db: GymDB, kcal: number | null, since: string): Promise<void> {
  const current = await getSettings(db)
  const { nutrition: _old, ...rest } = current
  await db.settings.put({ key: SETTINGS_KEY, value: kcal == null ? rest : { ...rest, nutrition: { kcal: Math.round(kcal), since } } })
}

/** Altura, año de nacimiento, sexo y actividad para calcular macros (D-139). */
export async function saveBodyProfile(db: GymDB, body: BodyProfile): Promise<void> {
  await db.settings.put({ key: SETTINGS_KEY, value: { ...(await getSettings(db)), body } })
}
