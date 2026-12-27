import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('tiempo: con 30 minutos recorta la sesion, avisa que queda afuera y lo ofrece en la extra', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  const tiempo = page.getByRole('group', { name: 'Tiempo disponible' })
  await expect(tiempo).toContainText('La sesión completa lleva unos')
  await expect(tiempo.getByRole('status')).toHaveCount(0)
  await tiempo.getByRole('button', { name: '30 min' }).click()
  const hoy = tiempo.getByRole('status')
  await expect(hoy).toContainText('Afuera:')
  const quedan = await hoy.getByRole('listitem').count()
  expect(quedan).toBeGreaterThan(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Ajustada a 30 minutos' })).toContainText('Hoy quedan afuera')
  await expect(page.getByRole('main').locator('ol > li')).toHaveCount(quedan)
  await page.reload()
  await expect(page.getByRole('main').locator('ol > li')).toHaveCount(quedan)
})
