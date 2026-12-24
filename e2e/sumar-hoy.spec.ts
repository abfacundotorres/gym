import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function startSession(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
}

test('sumar hoy: un ejercicio tuyo entra al final con 3 series y el plan no cambia', async ({ page }) => {
  await startSession(page)
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  const enPlan = await page.getByText('Curl polea baja').count()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
  const antes = await page.getByRole('progressbar', { name: 'Series hechas' }).getAttribute('aria-valuemax')
  await page.getByRole('button', { name: '+ Sumar un ejercicio hoy' }).click()
  await page.getByRole('textbox', { name: 'Buscar ejercicio para hoy' }).fill('polea baja')
  await page.getByRole('button', { name: '+ Curl polea baja' }).click()
  await expect(page.getByRole('heading', { name: /Curl polea baja/ }).or(page.getByText('Curl polea baja').first())).toBeVisible()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await expect(page.getByRole('link', { name: /Curl polea baja/ })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Series hechas' })).toHaveAttribute('aria-valuemax', String(Number(antes) + 3))

  // El plan sigue igual: el ejercicio no quedó en el día.
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await expect(page.getByText('Curl polea baja')).toHaveCount(enPlan)
})

test('sumar hoy: uno del catalogo se crea, y con "tambien en el plan" queda en el dia', async ({ page }) => {
  await startSession(page)
  await page.getByRole('button', { name: '+ Sumar un ejercicio hoy' }).click()
  await page.getByRole('button', { name: 'También dejarlo en el plan de este día' }).click()
  await page.getByRole('textbox').fill('hip thrust')
  await page.getByRole('button', { name: /^\+ Hip thrust \(máquina\)/ }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await expect(page.getByRole('link', { name: /Hip thrust \(máquina\)/ })).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await expect(page.getByText('Hip thrust (máquina)').first()).toBeVisible()
})
