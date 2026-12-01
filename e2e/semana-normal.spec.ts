import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

/** Importa el seed y pasa esta semana (lunes 09/11 en los e2e) a deload desde el Plan. */
async function deloadThisWeek(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Hacer deload esta semana' }).click()
  await expect(page.getByRole('button', { name: /^Esta semana es normal/ })).toBeVisible() // el Plan también lo ofrece
}

test('semana normal: desde Hoy el deload pasa a la semana siguiente (D-85)', async ({ page }) => {
  await deloadThisWeek(page)
  await page.goto('./#/')
  await expect(page.getByText(/^Semana de deload/)).toBeVisible()
  await expect(page.getByText('Semana 4 de 4')).toBeVisible()

  await page.getByRole('button', { name: 'Esta semana es normal', exact: true }).click()
  await expect(page.getByText(/^Semana de deload/)).toHaveCount(0)
  await expect(page.getByText('Semana 4 de 5')).toBeVisible() // un deload más lejos: el mesociclo se alarga una semana
  await page.goto('./#/plan')
  await expect(page.getByRole('button', { name: /^Esta semana es normal/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hacer deload esta semana' })).toBeVisible() // y se puede volver a pedir
})

test('semana normal: una sesión que nació de deload vuelve a tener rest-pause al entrenar normal (D-85)', async ({ page }) => {
  await deloadThisWeek(page)
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(page.getByText(/^Sesión de deload/)).toBeVisible()

  const marca = page.getByRole('group', { name: 'Marca' })
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(marca).toBeVisible()
  await expect(marca.getByRole('button', { name: 'Rest-pause' })).toHaveCount(0) // en deload no hay rest-pause ni drops
  await expect(marca.getByRole('button', { name: 'Drop' })).toHaveCount(0)

  await page.goBack()
  await page.getByRole('button', { name: 'Entrenar normal' }).click()
  await expect(page.getByText(/^Sesión de deload/)).toHaveCount(0)
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(marca.getByRole('button', { name: 'Rest-pause' })).toBeVisible()
  await expect(marca.getByRole('button', { name: 'Drop' })).toBeVisible()

  // Y las próximas sesiones de la semana ya no son de deload.
  await page.goto('./#/')
  await expect(page.getByText(/^Semana de deload/)).toHaveCount(0)
})
