import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function startThursday(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
}
const openPress = (page: Page) => page.getByRole('link', { name: /Press inclinado/ }).click()

test('saltear un ejercicio y deshacerlo', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: 'Más opciones' }).click()
  await page.getByRole('button', { name: 'Saltear ejercicio' }).click()
  await expect(page.getByText('Salteado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar serie' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer salteo' }).click()
  await expect(page.getByRole('button', { name: 'Guardar serie' })).toBeVisible()
})

test('editar y borrar una serie guardada', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('button', { name: 'Editar serie 1: 25×8' }).click()
  await page.getByRole('button', { name: 'Más Reps' }).click()
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Editar serie 1: 25×9' })).toBeVisible()
  await page.getByRole('button', { name: 'Editar serie 1: 25×9' }).click()
  await page.getByRole('button', { name: 'Borrar' }).click()
  await expect(page.getByRole('button', { name: /^Editar serie/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar serie' })).toBeVisible()
})

test('por que esta sugerencia: se abre y se cierra con la regla del dia', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: '¿Por qué esta sugerencia?' }).click()
  await expect(page.getByText(/Doble progresión|Doble progresión:|No hay historial/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Ocultar el porqué' }).click()
  await expect(page.getByText(/Doble progresión/)).toHaveCount(0)
})

test('tecnica: la ficha se despliega en la sesion y en el catalogo', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await expect(page.getByText('Errores comunes')).toHaveCount(0)
  await page.getByRole('button', { name: 'Técnica' }).click()
  await expect(page.getByText('Errores comunes')).toBeVisible()
  await expect(page.getByText(/Pautas generales, no reemplazan a un entrenador/)).toBeVisible()
  await page.getByRole('button', { name: 'Técnica' }).click()
  await expect(page.getByText('Errores comunes')).toHaveCount(0)
  await page.goto('./#/ejercicios/bench_flat_barbell')
  await page.getByRole('button', { name: 'Técnica' }).click()
  await expect(page.getByText('Escápulas juntas y abajo')).toBeVisible()
})

async function heavyRdl(page: Page) {
  await startThursday(page)
  await page.getByRole('link', { name: /Peso muerto rumano/ }).click()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  const aviso = page.getByRole('status', { name: 'Desgaste de hoy' })
  await expect(aviso).toContainText('más cansado que de costumbre')
  return aviso
}

test('fatiga en vivo: avisa tras muchas series pesadas y saltear lo ultimo baja el desgaste', async ({ page }) => {
  const aviso = await heavyRdl(page)
  await aviso.getByRole('button', { name: /^Saltear Zancadas/ }).click()
  await expect(page.getByText('Salteado').first()).toBeVisible()
  await expect(aviso).toHaveCount(0) // con las zancadas afuera la proyeccion vuelve a lo normal
})

test('fatiga en vivo: Seguir igual oculta el aviso', async ({ page }) => {
  const aviso = await heavyRdl(page)
  await aviso.getByRole('button', { name: 'Seguir igual' }).click()
  await expect(aviso).toHaveCount(0)
})

test('ejercicio completo: el RIR de la última serie se carga con un toque y se puede sacar', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  const grupo = page.getByRole('group', { name: 'RIR de la última serie' })
  await expect(grupo).toBeVisible()
  await grupo.getByRole('button', { name: '2', exact: true }).click()
  await expect(grupo.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  // Queda en la última serie (y solo en esa).
  await page.getByRole('button', { name: /^Editar serie 3/ }).click()
  await expect(page.getByRole('group', { name: 'RIR' }).getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: /^Editar serie 2/ }).click()
  await expect(page.getByRole('group', { name: 'RIR' }).getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  // Tocarlo de nuevo lo saca.
  await grupo.getByRole('button', { name: '2', exact: true }).click()
  await expect(grupo.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('ejercicio completo: pasar al siguiente, serie extra y saltar entre ejercicios', async ({ page }) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  await page.getByRole('button', { name: 'Repetir la anterior' }).click()
  await expect(page.getByText('Ejercicio completo')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar serie' })).toHaveCount(0)

  await page.getByRole('button', { name: '+ Serie extra' }).click()
  await expect(page.getByText('Serie 4 (extra)')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await expect(page.getByRole('button', { name: /^Editar serie/ })).toHaveCount(4)
  // Al guardar la extra vuelve la tarjeta, con el botón al siguiente ejercicio.
  await expect(page.getByText('Ejercicio completo')).toBeVisible()
  await page.getByRole('button', { name: /Siguiente: Jalón/ }).click()
  await expect(page.getByRole('heading', { name: /Jalón supino cerrado/ })).toBeVisible()

  await page.getByRole('button', { name: /Ir a Zancadas/ }).click()
  await expect(page.getByRole('heading', { name: 'Zancadas (mancuernas)' })).toBeVisible()
})

test('backup: exportar y restaurar en un navegador vacío conserva las sesiones', async ({ page, browser }, testInfo) => {
  await startThursday(page)
  await openPress(page)
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await page.getByRole('button', { name: 'Terminar sesión' }).click()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  // El título de la lista de la sesión también dice "Full body": se espera el Resumen, que es el destino real.
  await expect(page.getByRole('button', { name: 'Copiar resumen como texto' })).toBeVisible()

  // 6 sesiones del seed de prueba + la de hoy. Se espera el encabezado (si no, se cuenta la pantalla anterior).
  const SESSIONS = 7
  await page.goto('./#/historial')
  await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(SESSIONS)

  await page.goto('./#/ajustes')
  const download = page.waitForEvent('download', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Exportar JSON' }).click()
  const file = await (await download).path()
  expect(file, 'el navegador no guardó el archivo descargado').toBeTruthy()

  // Otro navegador, sin datos: se restaura solo con el archivo.
  const other = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport: { width: 412, height: 915 } })
  const p2 = await other.newPage()
  await p2.goto('./')
  await expect(p2.getByRole('heading', { name: 'Bienvenido' })).toBeVisible({ timeout: 15_000 })
  await p2.locator('input[type=file]').setInputFiles(file)
  await p2.getByRole('button', { name: 'Importar', exact: true }).click()
  await p2.goto('./#/historial')
  await expect(p2.getByRole('heading', { name: 'Historial' })).toBeVisible()
  await expect(p2.getByRole('main').getByRole('listitem')).toHaveCount(SESSIONS, { timeout: 15_000 })
  await p2.goto('./#/plan')
  await expect(p2.getByRole('heading', { name: 'Jueves: Full body' })).toBeVisible()
  await other.close()
})

test('sacar de la sesion: un ejercicio sin series se borra de la lista (cancelar no hace nada) y uno con series no se puede', async ({ page }) => {
  await startThursday(page)
  const filas = page.getByRole('list').last().getByRole('listitem')
  const antes = await filas.count()
  await openPress(page)
  await page.getByRole('button', { name: 'Más opciones' }).click()
  page.once('dialog', (d) => void d.dismiss())
  await page.getByRole('button', { name: 'Sacar de la sesión' }).click() // cancelar no saca nada
  await expect(page.getByRole('button', { name: 'Sacar de la sesión' })).toBeVisible()
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Sacar de la sesión' }).click()
  await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Press inclinado/ })).toHaveCount(0)
  await expect(filas).toHaveCount(antes - 1)

  // Con una serie cargada ya no se ofrece sacarlo.
  await page.getByRole('link', { name: /Jalón supino/ }).click()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('button', { name: 'Más opciones' }).click()
  await expect(page.getByRole('button', { name: 'Sacar de la sesión' })).toBeDisabled()
})
