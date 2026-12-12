import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('revision semanal: sin problemas no hay que tocar nada; con un dia pasado propone y aplica un recorte', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Revisión de la semana' }).click()
  await expect(page.getByRole('heading', { name: 'Revisión de la semana' })).toBeVisible()
  await expect(page.getByText('Esta semana no hace falta tocar nada')).toBeVisible()

  // Una serie más de peso muerto rumano deja al jueves por encima del presupuesto de fatiga.
  await page.goto('./#/plan')
  await page.locator('li', { hasText: 'Peso muerto rumano' }).first().getByRole('button', { name: 'Más Series' }).click()
  await page.getByRole('link', { name: 'Revisión de la semana' }).click()
  const lista = page.getByRole('list', { name: 'Cambios sugeridos' })
  await expect(lista.getByText(/está muy cargado: bajá Zancadas de 3 a 2 series/)).toBeVisible()
  await lista.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByText('Esta semana no hace falta tocar nada')).toBeVisible()
  await page.goto('./#/plan')
  await expect(page.locator('li', { hasText: 'Zancadas' }).first()).toContainText('2')
})

test('revision semanal: ignorar un cambio lo saca solo por esta semana', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.locator('li', { hasText: 'Peso muerto rumano' }).first().getByRole('button', { name: 'Más Series' }).click()
  await page.getByRole('link', { name: 'Revisión de la semana' }).click()
  await page.getByRole('button', { name: 'Ignorar esta semana' }).click()
  await expect(page.getByText('Esta semana no hace falta tocar nada')).toBeVisible()
})
