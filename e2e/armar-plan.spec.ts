import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('armar plan: elegir dias y prioridad, ver la propuesta y reemplazar el plan', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Armar un plan nuevo' }).click()

  const dias = page.getByRole('group', { name: 'Días' })
  for (const d of ['Lun', 'Mié', 'Vie']) await expect(dias.getByRole('button', { name: d, exact: true })).toHaveAttribute('aria-pressed', 'true')
  const propuesta = page.getByRole('list', { name: 'Plan propuesto' })
  await expect(propuesta.getByText('Cuerpo completo A')).toBeVisible()

  // Cuatro días: torso/pierna.
  await dias.getByRole('button', { name: 'Mar', exact: true }).click()
  await expect(propuesta.getByText('Torso A')).toBeVisible()
  await expect(propuesta.getByText('Pierna B')).toBeVisible()
  await page.getByRole('group', { name: 'Prioridad' }).getByRole('button', { name: 'Bíceps' }).click()

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Usar este plan' }).click()
  await expect(page).toHaveURL(/#\/plan$/)
  await expect(page.getByRole('heading', { name: 'Torso A' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pierna B' })).toBeVisible()

  // Antes de reemplazar, la app dejó una copia local con el plan viejo.
  await page.goto('./#/ajustes')
  await expect(page.getByText('Copias automáticas')).toBeVisible()
  await expect(page.getByText(/antes de reemplazar el plan/)).toBeVisible()
})
