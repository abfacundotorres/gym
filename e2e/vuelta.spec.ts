import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

// La última sesión del seed es del 05/11/2026: con la fecha fija, los días sin entrenar no dependen del día en que se corre.
async function importAt(page: Page, iso: string) {
  await page.clock.install({ time: new Date(`${iso}T10:00:00`) })
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
}

test('vuelta: tras 15 días sin entrenar se ofrece, baja la carga y las series, y queda en la sesión', async ({ page }) => {
  await importAt(page, '2026-11-20')
  const chip = page.getByRole('button', { name: 'Vuelta tras 15 días' })
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(/~95 % de la carga de la última vez, menos series y 2 en reserva/)).toBeVisible()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'Vuelta tras 15 días' })).toBeVisible()
  await page.getByRole('link', { name: /Press inclinado/ }).click()
  const card = page.getByRole('status').filter({ hasText: 'Vuelta' }).first()
  await expect(card).toContainText('Vuelta')
  await expect(card).toContainText(/22,5/) // 25 kg de la última vez, −5 %: 23,75 → baja un paso
  await expect(card).toContainText('Hace 15 días que no entrenás')

  // Persiste: al recargar sigue siendo una sesión de vuelta, en el ejercicio y en la lista de la sesión.
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: 'Hace 15 días que no entrenás' })).toBeVisible()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Vuelta tras 15 días' })).toBeVisible()
})

test('vuelta: se puede desactivar y entonces se entrena como siempre', async ({ page }) => {
  await importAt(page, '2026-11-20')
  await page.getByRole('button', { name: 'Vuelta tras 15 días' }).click()
  await expect(page.getByText('Hoy entrenás como siempre, con las sugerencias normales.')).toBeVisible()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(page.getByText(/Vuelta tras 15 días/)).toHaveCount(0)
  await page.getByRole('link', { name: /Press inclinado/ }).click()
  await expect(page.getByText('Hace 15 días que no entrenás')).toHaveCount(0)
  await expect(page.getByText('Vuelta', { exact: true })).toHaveCount(0)
})

test('vuelta: con 2 días sin entrenar no hay nada que ofrecer', async ({ page }) => {
  await importAt(page, '2026-11-07')
  await expect(page.getByRole('button', { name: 'Omitir y empezar' })).toBeVisible()
  await expect(page.getByText(/Vuelta tras/)).toHaveCount(0)
})

test('vuelta: tras 45 días la reducción es mayor (80 % y la mitad de las series)', async ({ page }) => {
  await importAt(page, '2026-12-20')
  await expect(page.getByText(/~80 % de la carga de la última vez, menos series y 3 en reserva/)).toBeVisible()
})

test('vuelta: los días mínimos se cambian en Ajustes → Reglas, y "Restablecer" vuelve a los de siempre', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-20T10:00:00') }) // 15 días después de la última sesión del seed
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()

  await page.goto('./#/ajustes')
  await page.getByText('Reglas del motor: vuelta, avisos y deload').click()
  await page.getByRole('button', { name: /^Días sin entrenar para sugerir la vuelta \(por defecto 10\): 10, tocar/ }).click()
  await page.getByRole('textbox', { name: 'Días sin entrenar para sugerir la vuelta (por defecto 10)' }).fill('20')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Días sin entrenar para sugerir la vuelta \(por defecto 10\): 20, tocar/ })).toBeVisible()
  // Se guardó: sobrevive a recargar.
  await page.reload()
  await page.getByText('Reglas del motor: vuelta, avisos y deload').click()
  await expect(page.getByRole('button', { name: /^Días sin entrenar para sugerir la vuelta \(por defecto 10\): 20, tocar/ })).toBeVisible()

  // Con 20 días mínimos, los 15 sin entrenar ya no son una pausa.
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('button', { name: 'Omitir y empezar' })).toBeVisible()
  await expect(page.getByText(/Vuelta tras/)).toHaveCount(0)

  // Restablecer: vuelve la vuelta.
  await page.goto('./#/ajustes')
  await page.getByText('Reglas del motor: vuelta, avisos y deload').click()
  await page.getByRole('button', { name: 'Restablecer las reglas' }).click()
  await expect(page.getByRole('button', { name: 'Restablecer las reglas' })).toHaveCount(0)
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('button', { name: 'Vuelta tras 15 días' })).toBeVisible()
})

// El bloque del seed empezó el 19/10: con 25 días sin entrenar, hoy iría por la semana 4 con tres semanas pausadas.
async function importOpen(page: Page, iso: string) {
  await page.clock.install({ time: new Date(`${iso}T10:00:00`) })
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
}

test('pausa larga: se ofrece un bloque nuevo, y al aceptarlo el bloque vuelve a la semana 1', async ({ page }) => {
  await importOpen(page, '2026-11-30')
  await expect(page.getByText('Pasaron 25 días sin entrenar')).toBeVisible()
  await page.getByRole('button', { name: 'Bloque nuevo' }).click()
  await expect(page.getByText('Pasaron 25 días sin entrenar')).toHaveCount(0)
  await page.goto('./#/plan')
  await expect(page.getByText('Semana 1 de 6')).toBeVisible()
  await expect(page.getByText(/Reinicio tras 25 días/)).toBeVisible()
})

test('pausa larga: "Seguir donde estaba" deja el bloque como estaba y no vuelve a preguntar esa semana', async ({ page }) => {
  await importOpen(page, '2026-11-30')
  await page.getByRole('button', { name: 'Seguir donde estaba' }).click()
  await expect(page.getByText('Pasaron 25 días sin entrenar')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Pasaron 25 días sin entrenar')).toHaveCount(0)
  await page.goto('./#/plan')
  await expect(page.getByText('Semana 4 de 6')).toBeVisible()
})

test('pausa corta: con 15 días no se ofrece reiniciar', async ({ page }) => {
  await importOpen(page, '2026-11-20')
  await expect(page.getByText(/Pasaron \d+ días sin entrenar/)).toHaveCount(0)
})
