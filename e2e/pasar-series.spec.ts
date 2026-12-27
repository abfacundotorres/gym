import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('series cargadas en el ejercicio equivocado: se pasan a otro en una sesion terminada', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.goto('./#/historial')
  await page.getByRole('link', { name: /05\/11/ }).first().click()
  await page.getByRole('link', { name: 'Ver / editar' }).click()
  const fila = page.getByRole('link', { name: /Curl inclinado/ })
  await expect(fila).toBeVisible()
  await fila.click()
  await page.getByRole('button', { name: 'Estas series eran de otro ejercicio' }).click()
  await page.getByRole('group', { name: 'Pasar las series' }).getByRole('button', { name: /Curl polea baja/ }).click()
  await expect(page.getByRole('heading', { name: 'Curl polea baja' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Editar serie 3: 17,5×10/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await page.getByRole('link', { name: '← Sesión' }).click()
  await expect(page.getByRole('link', { name: /Curl polea baja/ })).toBeVisible()
  await expect(fila).toHaveCount(0)
})
