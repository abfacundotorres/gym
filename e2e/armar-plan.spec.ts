import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function abrir(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
}
const sinDesborde = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)

test('armar plan: recomienda segun lo que buscas, explica pros y contras y reemplaza el plan', async ({ page }) => {
  await abrir(page)
  await page.getByRole('link', { name: 'Armar un plan nuevo' }).click()
  const rec = page.getByRole('region', { name: 'Recomendado' })
  await page.getByRole('button', { name: 'Ganar masa muscular' }).click()
  await page.getByRole('group', { name: 'Días por semana' }).getByRole('button', { name: '4', exact: true }).click()
  await expect(rec.getByRole('heading', { name: 'Upper Lower de 4 días' })).toBeVisible()
  await expect(rec.getByText('En contra')).toBeVisible()
  await page.getByRole('button', { name: 'Ganar fuerza' }).click()
  await expect(rec.getByRole('heading', { name: 'Fuerza de 4 días' })).toBeVisible()

  // Uno que no es el recomendado: se ven sus contras antes de entrar.
  await page.getByRole('button', { name: /^Bro Split de 5 días/ }).click()
  const bro = page.getByRole('region', { name: /Bro Split/ })
  await expect(bro.getByText('Pide más días de los que elegiste')).toBeVisible()
  await expect(bro.getByText('La mayoría de los músculos, una vez por semana.')).toBeVisible()
  await sinDesborde(page)
  await bro.getByRole('link', { name: 'Ver los ejercicios' }).click()
  const plan = page.getByRole('list', { name: 'Plan', exact: true })
  await expect(plan.locator('> li')).toHaveCount(5)

  // Sin los cinco días no se puede usar.
  const dias = page.getByRole('group', { name: 'Días' })
  await dias.getByRole('button', { name: 'Mar', exact: true }).click()
  await expect(page.getByText('Falta elegir 1 día.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Falta completar días' })).toBeDisabled()
  await dias.getByRole('button', { name: 'Jue', exact: true }).click()
  await page.getByLabel('Nombre del lunes').fill('Pecho pesado')
  await sinDesborde(page)

  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Usar este plan' }).click()
  await expect(page).toHaveURL(/#\/plan$/)
  await expect(page.getByRole('heading', { name: 'Pecho pesado' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Brazos' })).toBeVisible()

  // Antes de reemplazar, la app dejó una copia local con el plan viejo.
  await page.goto('./#/ajustes')
  await expect(page.getByText(/antes de reemplazar el plan/)).toBeVisible()

  // Las respuestas siguen puestas al volver de un plan.
  await page.goto('./#/plan/armar?obj=lower&dias=3&nivel=trained&corto=0')
  await rec.getByRole('link', { name: 'Ver los ejercicios' }).click()
  await page.getByRole('link', { name: '← Planes' }).click()
  await expect(rec.getByRole('heading', { name: 'Glúteos y piernas de 3 días' })).toBeVisible()
})

test('plan desde cero: cada dia necesita al menos un ejercicio', async ({ page }) => {
  await abrir(page)
  await page.goto('./#/plan/armar')
  await page.getByRole('link', { name: 'Empezar de cero' }).click()
  const dias = page.getByRole('group', { name: 'Días' })
  for (const d of ['Mié', 'Vie']) await dias.getByRole('button', { name: d, exact: true }).click()
  await expect(page.getByRole('button', { name: 'Falta completar días' })).toBeDisabled()
  await page.getByLabel('Nombre del lunes').fill('Mi lunes')
  await page.getByRole('button', { name: '+ Sumar ejercicio' }).click()
  await page.getByRole('group', { name: 'Sumar a Mi lunes' }).getByRole('button', { name: /^Hip thrust|^Press/ }).first().click()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Usar este plan' }).click()
  await expect(page.getByRole('heading', { name: 'Mi lunes' })).toBeVisible()
})

test('agregar un dia prearmado, retocarlo, renombrarlo y quitarlo', async ({ page }) => {
  await abrir(page)
  await page.getByRole('link', { name: '+ Agregar un día' }).click()
  const semana = page.getByRole('group', { name: 'Día de la semana' })
  await expect(semana.getByRole('button', { name: 'Lun', exact: true })).toHaveCount(0) // ya está en el plan
  await expect(page.getByRole('button', { name: 'Agregar al plan' })).toBeDisabled()
  await semana.getByRole('button', { name: 'Sáb', exact: true }).click()
  await page.getByRole('group', { name: 'Punto de partida' }).getByRole('button', { name: 'Brazos' }).click()
  await page.getByRole('button', { name: /^Más series/ }).first().click()
  await sinDesborde(page)
  await page.getByRole('button', { name: 'Agregar al plan' }).click()
  await expect(page.getByRole('heading', { name: 'Brazos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lunes: Torso' })).toBeVisible() // el resto sigue igual

  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await page.getByRole('button', { name: 'Cambiar nombre de Brazos' }).click()
  await page.getByLabel('Nombre del sábado').fill('Brazos del sábado')
  await page.getByRole('button', { name: 'Guardar nombre' }).click()
  await expect(page.getByRole('heading', { name: 'Brazos del sábado' })).toBeVisible()
  await sinDesborde(page)
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Quitar Brazos del sábado' }).click()
  await expect(page.getByRole('heading', { name: 'Brazos del sábado' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Lunes: Torso' })).toBeVisible()
})

test('armar plan con una molestia: marca los ejercicios que cargan la zona y ofrece primero los otros', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByRole('button', { name: 'Anotar una molestia' }).click()
  await page.getByRole('group', { name: 'Zona', exact: true }).getByRole('button', { name: 'Rodilla', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await page.goto('./#/plan/armar/ul4')
  await expect(page.getByRole('note').filter({ hasText: 'zona con molestia' })).toBeVisible()
  const plan = page.getByRole('list', { name: 'Plan', exact: true })
  await expect(plan.getByText('carga rodilla').first()).toBeVisible()
  await expect(plan.locator('> li').first().getByText('carga rodilla')).toHaveCount(0) // el día de torso no
  await sinDesborde(page)
})
