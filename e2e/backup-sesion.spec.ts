import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function trainOne(page: Page) {
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await page.getByRole('button', { name: 'Terminar sesión' }).click()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await expect(page).toHaveURL(/resumen$/)
}

test('copia al terminar: se ofrece si hay sesiones sin respaldar, se descarga ahí mismo y deja de ofrecerse', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await trainOne(page)

  await expect(page.getByText('Hay sesiones sin respaldar')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Guardar copia ahora' }).click()])
  expect(download.suggestedFilename()).toMatch(/^gym-backup-.*\.json$/)
  await expect(page.getByRole('status').filter({ hasText: 'Copia descargada' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar copia ahora' })).toHaveCount(0)

  // Con la copia hecha, en Hoy ya no está el aviso.
  await page.goto('./#/')
  await expect(page.getByText(/Hace más de 7 días que no hacés backup/)).toHaveCount(0)
})

test('backup con un toque desde Hoy: el aviso tiene su boton, descarga y se va', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await trainOne(page)
  await page.goto('./#/')
  const aviso = page.getByRole('status', { name: 'Backup pendiente' })
  await expect(aviso).toContainText('sin respaldar')
  const [download] = await Promise.all([page.waitForEvent('download'), aviso.getByRole('button', { name: 'Guardar backup ahora' }).click()])
  expect(download.suggestedFilename()).toMatch(/^gym-backup-.*\.json$/)
  await expect(aviso).toContainText('Copia descargada')
  await expect(aviso.getByRole('button', { name: 'Guardar backup ahora' })).toHaveCount(0)
})
