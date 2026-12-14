import { expect, test } from './base'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))
const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

test('progreso: con poco historial muestra la adherencia y explica que faltan datos', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Progreso →' }).click()
  await expect(page.getByRole('heading', { name: 'Progreso' })).toBeVisible()
  await expect(page.getByText(/Sesiones: \d+ de \d+ del plan/)).toBeVisible()
  await expect(page.getByText(/Para comparar hacen falta al menos 2 sesiones/)).toBeVisible()
  await expect(page.getByText(/Hacen falta 4 semanas con datos/)).toBeVisible()
})

test('progreso: con semanas de historial muestra cambios parejos y la proyeccion', async ({ page }, testInfo) => {
  // Las mismas sesiones repetidas 4, 8 y 12 semanas antes: el e1RM queda parejo en todas las ventanas.
  const data = JSON.parse(readFileSync(seed, 'utf8')) as { sessions: { date: string }[] }
  const extra = [28, 56, 84].flatMap((d) => data.sessions.map((s) => ({ ...structuredClone(s), date: shift(s.date, d) })))
  const file = testInfo.outputPath('seed-largo.json')
  writeFileSync(file, JSON.stringify({ ...data, sessions: [...data.sessions, ...extra] }))
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(file)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/progreso')
  const cambios = page.getByRole('list', { name: 'Cambios por ejercicio' })
  await expect(cambios.getByText(/parejo/).first()).toBeVisible()
  await expect(page.getByRole('list', { name: 'Proyección' }).getByText(/Parejo en ~/).first()).toBeVisible()
  await expect(page.getByRole('note')).toBeVisible()
})

test('progreso: compara el bloque actual con el anterior', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  // Un bloque anterior, mas liviano, con el mismo ejercicio que ya tiene el bloque de la semilla.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('gym'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    const all = await new Promise<{ mesocycleId: string | null; date: string; items: { exerciseId: string; sets: { weight: number | null }[] }[] }[]>((res) => {
      const r = db.transaction('sessions').objectStore('sessions').getAll(); r.onsuccess = () => res(r.result)
    })
    const base = all.find((x) => x.mesocycleId != null)!
    const tx = db.transaction('sessions', 'readwrite')
    for (let i = 0; i < 3; i++) {
      const items = base.items.map((it) => ({ ...structuredClone(it), sets: it.sets.map((st) => ({ ...st, id: `o${i}${Math.random()}`, weight: st.weight == null ? null : Math.round(st.weight * 0.8 * 2) / 2 })) }))
      tx.objectStore('sessions').put({ ...structuredClone(base), id: `viejo-${i}`, date: `2026-06-0${i + 1}`, mesocycleId: 'bloque-viejo', items, exerciseIds: items.map((x) => x.exerciseId) })
    }
    await new Promise<void>((res) => { tx.oncomplete = () => res() })
    db.close()
  })
  await page.goto('./#/progreso')
  await expect(page.getByRole('heading', { name: 'Este bloque contra el anterior' })).toBeVisible()
  await expect(page.getByText(/Anterior \(desde el 01\/06\)/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Bloque contra bloque' }).getByText(/mejoró/).first()).toBeVisible()
})
