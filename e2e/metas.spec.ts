import { expect, test } from './base'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

test('metas del bloque: sin bloques anteriores no aparece la tarjeta', async ({ page }) => {
  // El seed solo tiene el bloque actual: no hay ritmo de bloques anteriores.
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.goto('./#/plan')
  await expect(page.getByRole('heading', { name: 'Mesociclo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Metas del bloque' })).toHaveCount(0)

})

test('metas del bloque: con dos bloques anteriores muestra la meta y el estado', async ({ page }, testInfo) => {
  // Con las mismas sesiones repetidas en las dos ventanas anteriores (6 semanas cada una), el ritmo es 0: la meta es mantener.
  const data = JSON.parse(readFileSync(seed, 'utf8')) as { sessions: { date: string; day: string }[] }
  const extra = [42, 46, 80, 84].flatMap((d) => data.sessions.map((s) => ({ ...structuredClone(s), date: shift(s.date, d) })))
  const file = testInfo.outputPath('seed-largo.json')
  writeFileSync(file, JSON.stringify({ ...data, sessions: [...data.sessions, ...extra] }))
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(file)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.goto('./#/plan')
  const card = page.getByRole('heading', { name: 'Metas del bloque' }).locator('..')
  await expect(card).toBeVisible()
  await expect(card.getByText(/Meta: mantener/).first()).toBeVisible()
  await expect(card.getByText(/partís de .* esta semana .* vas por/).first()).toBeVisible()
})
