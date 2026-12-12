import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function addWeight(page: Page, date: string, kg: string) {
  await page.getByLabel('Peso (kg)').fill(kg)
  await page.getByLabel('Día', { exact: true }).fill(date)
  await page.getByRole('button', { name: 'Guardar peso' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible()
}

test('comida: proteina por kg, ajuste de calorias segun el peso y espera tras el cambio', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByRole('group', { name: 'Fase' }).getByRole('button', { name: 'Bulk', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()

  await page.goto('./#/peso')
  await addWeight(page, '2026-10-19', '80')
  await expect(page.getByText('Proteína:')).toContainText('130 a 175 g por día')
  await expect(page.getByText(/Con 3 semanas de peso aparece/)).toBeVisible()
  await addWeight(page, '2026-10-26', '80')
  await addWeight(page, '2026-11-02', '80')

  // Peso plano en bulk: sugiere sumar.
  await expect(page.getByRole('note').filter({ hasText: 'sumá ~250 kcal por día' })).toBeVisible()

  // Con las calorías anotadas hoy (09/11), el peso cuenta desde el 16/11: hay que esperar.
  await page.getByLabel('Calorías que comés por día (promedio)').fill('2800')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Hoy comés ~2800 kcal por día')).toBeVisible()
  await expect(page.getByText(/Hacen falta 3 semanas de peso desde el 16\/11/)).toBeVisible()

  await page.getByRole('button', { name: 'Borrar las calorías' }).click()
  await expect(page.getByLabel('Calorías que comés por día (promedio)')).toBeVisible()
})
