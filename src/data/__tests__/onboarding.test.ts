import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { blankPlan, starterPlan } from '../../engine/onboarding'
import { applyImport, exportBackup, getSettings, parseImportText } from '../backup'
import { createDB, type GymDB } from '../db'
import { completeOnboarding, type OnboardingResult } from '../onboardingRepo'
import { backupSchema } from '../schemas'

let n = 0
const dbs: GymDB[] = []
const open = () => { const db = createDB(`alta-${n++}`); dbs.push(db); return db }
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

const input = (over: Partial<OnboardingResult> = {}): OnboardingResult => ({
  gear: 'gym', level: 'new', phase: 'cut', weightText: '82,4', acceptedAt: 1000,
  plan: starterPlan({ gear: 'gym', level: 'new', weekdays: [1, 4], priority: [] }), ...over,
})

describe('completeOnboarding (D-132)', () => {
  it('deja la app lista: ejercicios, plan, bloque desde el lunes, objetivo y peso; el backup es válido', async () => {
    const db = open()
    expect(await completeOnboarding(db, input(), '2026-11-12')).toBe(true)
    expect((await db.planDays.toArray()).map((d) => d.weekday).sort()).toEqual([1, 4])
    expect(await db.mesocycles.toArray()).toMatchObject([{ startDate: '2026-11-09', status: 'active', phase: 'cut', accumulationWeeks: 5 }])
    expect((await getSettings(db)).volumeTarget.chest).toEqual([4, 8])
    expect((await getSettings(db)).disclaimer).toEqual({ version: 1, at: 1000 })
    expect(await db.bodyweights.toArray()).toMatchObject([{ date: '2026-11-12', kg: 82.4 }])
    expect(backupSchema.safeParse(await exportBackup(db)).success).toBe(true)
  })
  it('sin peso ni fase no inventa ninguno, y un nombre vacío toma uno por defecto', async () => {
    const db = open()
    const plan = input().plan.map((d) => ({ ...d, name: ' ' }))
    expect(await completeOnboarding(db, input({ phase: null, weightText: '', plan }), '2026-11-12')).toBe(true)
    expect(await db.bodyweights.count()).toBe(0)
    expect((await db.mesocycles.toArray())[0]).not.toHaveProperty('phase')
    expect((await db.planDays.toArray()).map((d) => d.name)).toEqual(['Día 1', 'Día 2'])
  })
  it('nunca pisa datos que ya existen', async () => {
    const db = open()
    await completeOnboarding(db, input(), '2026-11-12')
    const before = await exportBackup(db, 0)
    expect(await completeOnboarding(db, input({ gear: 'dumbbells', phase: 'bulk' }), '2026-12-01')).toBe(false)
    expect(await exportBackup(db, 0)).toEqual(before)
  })
  it('sin aceptar el aviso de responsabilidad no se guarda nada (D-133)', async () => {
    const db = open()
    expect(await completeOnboarding(db, input({ acceptedAt: null }), '2026-11-12')).toBe(false)
    expect(await db.exercises.count()).toBe(0)
    expect(await db.settings.count()).toBe(0)
  })
  it('el aviso aceptado sobrevive a exportar e importar', async () => {
    const a = open(), b = open()
    await completeOnboarding(a, input(), '2026-11-12')
    const parsed = parseImportText(JSON.stringify(await exportBackup(a)))
    if (!parsed.ok) throw new Error(parsed.error)
    await applyImport(b, parsed.data, 'replace')
    expect((await getSettings(b)).disclaimer).toEqual({ version: 1, at: 1000 })
  })
  it('un plan vacío o con un día sin ejercicios no se guarda', async () => {
    const db = open()
    expect(await completeOnboarding(db, input({ plan: [] }), '2026-11-12')).toBe(false)
    expect(await completeOnboarding(db, input({ plan: blankPlan([1]) }), '2026-11-12')).toBe(false)
    expect(await db.exercises.count()).toBe(0)
  })
})
