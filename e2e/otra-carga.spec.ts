import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('otra carga: el sillón con discos se crea en la sesión, en kg totales, y queda como opción del plan', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 2 (Pierna A)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Sillón extensor/ }).click()
  await expect(page.getByText('Peso (ladr.)')).toBeVisible()

  await page.getByRole('button', { name: 'Más opciones' }).click()
  await page.getByRole('button', { name: /Cargar de otra forma/ }).click()
  await page.getByRole('button', { name: 'Crear y usar hoy' }).click()

  await expect(page.getByRole('heading', { name: 'Sillón extensor (discos)' })).toBeVisible()
  await expect(page.getByText('Peso (kg)')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Variante' }).getByRole('button', { name: 'Discos' })).toBeVisible()
})
