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
