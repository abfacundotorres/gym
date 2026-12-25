import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { exportBackup, getSettings } from '../backup'
import { createDB } from '../db'
import { backupSchema } from '../schemas'
import { saveBodyProfile, saveNutrition } from '../settingsRepo'

it('los datos para macros se guardan sin pisar otros ajustes y viajan en el backup (D-139)', async () => {
  const db = createDB('body-profile')
  await saveNutrition(db, 2500, '2026-11-09')
  await saveBodyProfile(db, { heightCm: 180, birthYear: 1996, activity: 'low' })
  expect(await getSettings(db)).toMatchObject({ nutrition: { kcal: 2500 }, body: { heightCm: 180 } })
  const back = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db))))
  expect(back.data.settings?.body).toEqual({ heightCm: 180, birthYear: 1996, activity: 'low' })
  await db.delete()
})
