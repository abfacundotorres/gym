import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('macros: con altura, peso y objetivo sugiere calorias y macros, y se pueden seguir', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Comida y macros' }).click()

  const ver = page.getByRole('button', { name: 'Ver mis macros' })
  await page.getByLabel('Altura (cm)').fill('1,80')
  await page.getByLabel('Peso (kg)').fill('80')
  await page.getByLabel('Año de nacimiento').fill('1996')
  await page.getByRole('button', { name: 'Sentado casi todo el día' }).click()
  await expect(ver).toBeDisabled() // falta el sexo
  await page.getByRole('button', { name: 'Hombre', exact: true }).click()
  await ver.click()

  await expect(page.getByText('IMC 24,7.')).toBeVisible()
  const macros = page.getByRole('region', { name: 'Macros por día' })
  await page.getByRole('button', { name: 'Bajar grasa' }).click()
  await expect(macros).toContainText('2000 kcal')
  await expect(macros).toContainText('175 g')
  await page.getByRole('button', { name: 'Ganar músculo' }).click()
  await expect(macros).toContainText('2800 kcal')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

  await macros.getByRole('button', { name: 'Empezar a comer esto' }).click()
  await expect(macros.getByRole('status')).toContainText('Anotado: 2800 kcal')
  // El bloque queda en la fase del objetivo, con un toque (D-140).
  const fase = page.getByRole('region', { name: 'Fase del bloque' })
  await fase.getByRole('button', { name: 'Pasar el bloque a Bulk' }).click()
  await expect(fase).toHaveCount(0)
  await page.getByRole('button', { name: 'Bajar grasa' }).click()
  await expect(fase).toContainText('Tu bloque está en Bulk; para bajar grasa va Cut.')
  await page.reload()
  await expect(page.getByText('IMC 24,7.')).toBeVisible()

  // Peso bajo para la altura: no ofrece recortar. Menor de 18: no sugiere nada.
  await page.getByRole('button', { name: 'Cambiar mis datos' }).click()
  await page.getByLabel('Peso (kg)').fill('58')
  await ver.click()
  await expect(page.getByText(/no propongo comer menos/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bajar grasa' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Cambiar mis datos' }).click()
  await page.getByLabel('Año de nacimiento').fill('2010')
  await ver.click()
  await expect(page.getByText(/Para menores de 18/)).toBeVisible()
  await expect(macros).toHaveCount(0)
})
