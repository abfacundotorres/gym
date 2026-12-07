import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

// El reloj es el lunes 09/11 y el seed termina el jueves 05/11 (Full body, con press inclinado): el pecho se entrenó hace 4 días.
test('agujetas: se pregunta por lo que entrenaste hace poco, queda en la sesión y no cuenta como base de progresión', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()

  const agujetas = page.getByRole('group', { name: 'Agujetas' })
  await expect(agujetas.getByText('¿Cómo estás de agujetas?')).toBeVisible()
  await expect(agujetas.getByText('Pecho')).toBeVisible()
  await agujetas.getByRole('button', { name: 'Pecho: agujetas bastante' }).click()
  await expect(agujetas.getByRole('button', { name: 'Pecho: agujetas bastante' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()

  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(page.getByText(/Agujetas en el músculo \(bastantes\)/)).toBeVisible()
  await expect(page.getByText(/no cuenta como base de progresión/)).toBeVisible()

  // Otro músculo sin agujetas marcadas: sin aviso.
  await page.goBack()
  await page.getByRole('link', { name: /Jalón supino/ }).first().click()
  await expect(page.getByText(/Agujetas en el músculo/)).toHaveCount(0)
})

test('cansancio: "vengo muy cansado o con resaca" avisa que hoy no se suben cargas', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Vengo muy cansado o con resaca' }).click()
  await expect(page.getByText(/Hoy no se suben cargas: mismo peso/)).toBeVisible()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(page.getByText('Hoy podés dejarlo en 2 series.')).toBeVisible()
})
