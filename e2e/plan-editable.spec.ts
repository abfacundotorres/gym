import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function openPlan(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
}
/** Nombres de ejercicios del primer día del plan, en orden. */
const firstDay = (page: Page) => page.locator('section ul').first().locator('li > div:first-child .font-medium').allTextContents()

test('plan: sumar un ejercicio existente, subirlo, bajarlo y sacarlo (el historial se conserva)', async ({ page }) => {
  await openPlan(page)
  const before = await firstDay(page)
  expect(before).not.toContain('Curl polea baja')

  await page.getByRole('button', { name: '+ Agregar ejercicio' }).first().click()
  await page.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('polea baja')
  await page.getByRole('button', { name: '+ Curl polea baja' }).click()
  await expect.poll(() => firstDay(page)).toEqual([...before, 'Curl polea baja'])

  await page.getByRole('button', { name: 'Subir Curl polea baja' }).click()
  await expect.poll(async () => (await firstDay(page)).slice(-2)).toEqual(['Curl polea baja', before.at(-1)])
  await page.getByRole('button', { name: 'Bajar Curl polea baja' }).click()
  await expect.poll(() => firstDay(page)).toEqual([...before, 'Curl polea baja'])
  await expect(page.getByRole('button', { name: 'Bajar Curl polea baja' })).toBeDisabled()

  // Persiste al recargar.
  await page.reload()
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await expect.poll(() => firstDay(page)).toEqual([...before, 'Curl polea baja'])

  // Sacar uno con historial (Press banca plano): se confirma y el historial sigue.
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /^Sacar Press banca plano/ }).click()
  await expect.poll(() => firstDay(page)).not.toContain('Press banca plano (barra)')
  await page.goto('./#/historial/ej/bench_flat_barbell')
  await expect(page.getByText(/\d+\/\d+/).first()).toBeVisible()
})

test('plan: crear un ejercicio nuevo desde el día y que quede en el plan y en Ejercicios', async ({ page }) => {
  await openPlan(page)
  await page.getByRole('button', { name: '+ Agregar ejercicio' }).first().click()
  await page.getByRole('link', { name: 'Crear un ejercicio nuevo' }).click()

  const create = page.getByRole('button', { name: /^Crear y agregar a/ })
  await expect(create).toBeDisabled()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Remo unilateral (mancuerna)')
  await expect(create).toBeDisabled() // falta un músculo primario
  await page.getByRole('group', { name: 'Músculos primarios' }).getByRole('button', { name: 'Dorsales' }).click()
  await page.getByRole('group', { name: 'Unidad' }).getByRole('button', { name: 'Por mano (mancuerna)' }).click()
  await expect(create).toBeEnabled()
  await create.click()

  await expect(page).toHaveURL(/#\/plan$/)
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await expect.poll(async () => (await firstDay(page)).at(-1)).toBe('Remo unilateral (mancuerna)')

  await page.goto('./#/ejercicios/remo_unilateral_mancuerna')
  await expect(page.getByRole('heading', { name: 'Remo unilateral (mancuerna)' })).toBeVisible()
  await expect(page.getByText('Usado en 0 sesiones')).toBeVisible()
})

test('plan: avisa cuando un músculo junta más de 10 series en un día y deja de avisar al bajarlas', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  await page.goto('./#/plan')
  const aviso = page.getByRole('note', { name: 'Reparto del plan' })
  await expect(aviso).toHaveCount(0) // el plan de partida está bien repartido

  // Pecho en el primer día: press plano (3) sube a 8 y se suma el press inclinado (3 más): 11 series.
  const banca = page.locator('li', { hasText: 'Press banca plano' }).first()
  for (let i = 0; i < 5; i++) await banca.getByRole('button', { name: 'Más Series' }).click()
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await page.getByRole('button', { name: '+ Agregar ejercicio' }).first().click()
  await page.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('inclinado')
  await page.getByRole('button', { name: /^\+ Press inclinado/ }).first().click()
  await expect(aviso).toContainText(/Pecho en Lunes: Torso: \d+ series en un día/)

  await banca.getByRole('button', { name: 'Menos Series' }).click()
  await banca.getByRole('button', { name: 'Menos Series' }).click()
  // El día sigue cargado (D-116), pero ya no hay aviso de series de pecho en un día.
  await expect(aviso).not.toContainText('series en un día')
})

test('descanso: en un compuesto, bajar el descanso de 2 min muestra la pauta; en un aislado, la de 1 min', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()

  await page.goto('./#/ejercicios/bench_flat_barbell') // compuesto, 150 s
  const nota = page.getByRole('note').filter({ hasText: 'entre series' })
  await expect(nota).toHaveCount(0)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Menos Descanso (s)' }).click() // 105 s
  await expect(nota).toContainText('En un compuesto suelen recomendarse 2 min o más')
  await page.getByRole('button', { name: 'Más Descanso (s)' }).click() // 120 s: justo en el piso
  await expect(nota).toHaveCount(0)

  await page.goto('./#/ejercicios/lateral_raise_db') // aislado, 75 s
  await expect(nota).toHaveCount(0)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Menos Descanso (s)' }).click() // 45 s
  await expect(nota).toContainText('En un aislado suele alcanzar 1 min')
})

test('reps: un compuesto con rango muy alto sugiere 6 a 10 y el botón lo aplica', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()

  await page.goto('./#/ejercicios/bench_flat_barbell')
  const nota = page.getByRole('note').filter({ hasText: 'se suele trabajar en 6 a 10' })
  await expect(nota).toHaveCount(0)
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Más Reps mín.' }).click() // sube también el máximo
  await expect(nota).toBeVisible()
  await nota.getByRole('button', { name: 'Usar 6–10' }).click()
  await expect(nota).toHaveCount(0)
})

test('plan: bajar las zancadas a 2 series y hacerlas opcionales; quedan marcadas y persisten', async ({ page }) => {
  await openPlan(page)
  const jueves = page.getByRole('heading', { name: 'Jueves: Full body' }).locator('..')
  const fila = jueves.getByRole('listitem').filter({ hasText: 'Zancadas' })
  await fila.getByRole('button', { name: 'Menos Series' }).click()
  await expect(fila.getByRole('button', { name: /Opcional: Zancadas/ })).toHaveAttribute('aria-pressed', 'false')
  await fila.getByRole('button', { name: /Opcional: Zancadas/ }).click()
  await expect(fila.getByRole('button', { name: /Opcional: Zancadas/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(fila.getByText('(opcional)')).toBeVisible()

  // Persiste al recargar.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Jueves: Full body' }).locator('..').getByRole('listitem').filter({ hasText: 'Zancadas' }).getByText('(opcional)')).toBeVisible()
})

test('plan: sumar un ejercicio del catalogo lo crea, queda en el dia y ya no se ofrece', async ({ page }) => {
  await openPlan(page)
  const before = await firstDay(page)
  await page.getByRole('button', { name: '+ Agregar ejercicio' }).first().click()
  const cat = page.getByRole('group', { name: 'Del catálogo' })
  const buscar = page.getByLabel('Buscar ejercicio')
  await expect(cat.getByText(/más en el catálogo/)).toBeVisible()
  await buscar.fill('hip thrust')
  await expect(cat.getByRole('button', { name: '+ Hip thrust (máquina)' })).toBeVisible()
  await buscar.fill('camilla femoral')
  await expect(cat.getByRole('button', { name: '+ Camilla femoral acostado' })).toBeVisible()
  await expect(cat.getByRole('button', { name: '+ Camilla femoral sentado' })).toHaveCount(0) // ya lo tenés
  await buscar.fill('rumano')
  await cat.getByRole('button', { name: '+ Peso muerto rumano (Smith)' }).click()
  await expect.poll(() => firstDay(page)).toEqual([...before, 'Peso muerto rumano (Smith)'])

  // Quedó creado: ya no se ofrece del catálogo, y aparece entre los ejercicios para otro día.
  await page.getByRole('button', { name: '+ Agregar ejercicio' }).first().click()
  await buscar.fill('rumano')
  await expect(cat.getByRole('button', { name: '+ Peso muerto rumano (mancuernas)' })).toBeVisible()
  await expect(cat.getByRole('button', { name: '+ Peso muerto rumano (Smith)' })).toHaveCount(0)
  await page.reload()
  await page.getByRole('button', { name: 'Editar ejercicios' }).click()
  await expect.poll(() => firstDay(page)).toEqual([...before, 'Peso muerto rumano (Smith)'])
})
