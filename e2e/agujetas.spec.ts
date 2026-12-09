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

test('cansancio: "vengo a duras penas" avisa que hoy no se suben cargas', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Vengo a duras penas' }).click()
  await expect(page.getByText(/Hoy no se suben cargas: mismo peso/)).toBeVisible()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(page.getByText('Hoy podés dejarlo en 2 series.')).toBeVisible()
})

// El reloj es la semana 4 de un bloque de 5 semanas de acumulación: la meta de esa semana es dejar 2 en reserva (el press banca es compuesto: 3).
test('meta de esfuerzo: Hoy muestra la de la semana, queda en la sesión y se recuerda en el ejercicio', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText(/Esta semana:\s*dejá 2 en reserva/)).toBeVisible()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(page.getByText(/Meta de esfuerzo: dejá 3 en reserva/)).toBeVisible()
})

test('feedback: al terminar se responde pump y carga por músculo, y queda guardado', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press inclinado/ }).click()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await page.getByRole('button', { name: 'Terminar sesión' }).click()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()

  const pecho = page.getByRole('group', { name: 'Pecho: cómo te fue' })
  await expect(pecho).toBeVisible()
  await pecho.getByRole('button', { name: 'Pecho: pump mucho' }).click()
  await pecho.getByRole('button', { name: 'Pecho: carga pesada' }).click()
  await expect(pecho.getByRole('button', { name: 'Pecho: pump mucho' })).toHaveAttribute('aria-pressed', 'true')
  // Tocar de nuevo la misma respuesta la saca.
  await pecho.getByRole('button', { name: 'Pecho: carga pesada' }).click()
  await expect(pecho.getByRole('button', { name: 'Pecho: carga pesada' })).toHaveAttribute('aria-pressed', 'false')
  await page.reload()
  await expect(page.getByRole('group', { name: 'Pecho: cómo te fue' }).getByRole('button', { name: 'Pecho: pump mucho' })).toHaveAttribute('aria-pressed', 'true')
})

test('factores del día: dormí mal no sube cargas, enfermo saca una serie y calor avisa del descanso', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  const grupo = page.getByRole('group', { name: 'Factores del día' })
  await grupo.getByRole('button', { name: 'Dormí mal' }).click()
  await expect(grupo.getByText(/No se suben cargas: mismo peso/)).toBeVisible()
  await grupo.getByRole('button', { name: 'Enfermo' }).click()
  await expect(grupo.getByText(/una serie menos por ejercicio/)).toBeVisible()
  await grupo.getByRole('button', { name: 'Hace mucho calor' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press banca plano/ }).click()
  await expect(page.getByText('Hoy podés dejarlo en 2 series.')).toBeVisible()
  await expect(page.getByText(/Hace calor: descansá unos 30 s más/)).toBeVisible()
})
