import { expect, test, type Page } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

async function importSeed(page: Page) {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
}

/** Una sesión del jueves terminada ayer con una sola serie hecha: lo demas quedo pendiente. */
async function pendingThursday(page: Page) {
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('gym'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    const items = [{ exerciseId: 'rdl_barbell', sets: [{ id: 'z1', type: 'W', weight: 20, reps: 10, doneAt: 1 }, { id: 'z2', type: 'W', weight: 20, reps: 10, doneAt: 2 }, { id: 'z3', type: 'W', weight: 20, reps: 10, doneAt: 3 }] }]
    const tx = db.transaction('sessions', 'readwrite')
    tx.objectStore('sessions').put({ id: 'ayer', date: '2026-11-08', planDayId: 'jueves_full_body', mesocycleId: 'meso-2026-10-19', note: '', startedAt: 5, finishedAt: 6, status: 'finished', source: 'app', items, exerciseIds: ['rdl_barbell'] })
    await new Promise<void>((res) => { tx.oncomplete = () => res() })
    db.close()
  })
}

test('sesion extra: arranca con lo pendiente, se puede cambiar y queda marcada como extra', async ({ page }) => {
  await importSeed(page)
  await pendingThursday(page)
  await page.goto('./#/extra')
  await expect(page.getByRole('heading', { name: 'Sesión extra' })).toBeVisible()
  const aviso = page.getByRole('status').filter({ hasText: 'quedó pendiente' })
  await expect(aviso).toBeVisible()
  await expect(aviso).not.toContainText('Peso muerto rumano')

  const empezar = page.getByRole('button', { name: /^Empezar sesión extra/ })
  const n = Number(/\((\d+)\)/.exec((await empezar.textContent())!)![1])
  expect(n).toBeGreaterThan(0)
  await page.getByRole('textbox', { name: 'Buscar otro ejercicio' }).fill('polea baja')
  await page.getByRole('button', { name: '+ Curl polea baja' }).click()
  await expect(empezar).toHaveText(`Empezar sesión extra (${n + 1})`)
  // La barra fija de abajo tapa el borde del viewport al que Playwright alinea el boton: se dispara el toque directo.
  const sacar = page.getByRole('button', { name: /^Sacar Curl polea baja/ })
  await sacar.dispatchEvent('click')
  await expect(empezar).toHaveText(`Empezar sesión extra (${n})`)

  await empezar.click()
  await expect(page.getByRole('heading', { name: 'Sesión extra' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
  await expect(page.getByRole('link', { name: /rumano/i })).toHaveCount(0)

  // Mientras hay una sesión en curso no se arma otra.
  await page.goto('./#/extra')
  await expect(page.getByText('Ya tenés una sesión en curso')).toBeVisible()
})

test('sesion extra: sin pendientes se arma a mano, y no cuenta como sesion de la semana', async ({ page }) => {
  // Más de 7 días después de la última sesión: lo que quedó sin hacer ya no se ofrece.
  await page.clock.setFixedTime(new Date('2026-11-16T10:00:00'))
  await importSeed(page)
  await page.goto('./#/')
  const antes = await page.getByText(/\d+ de \d+ sesiones esta semana/).textContent()
  await page.getByRole('link', { name: /Sesión extra/ }).click()
  await expect(page.getByRole('list', { name: 'Ejercicios del día' })).toBeVisible()
  await expect(page.getByText('quedó pendiente')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Buscar otro ejercicio' }).fill('hip thrust')
  await page.getByRole('button', { name: /^\+ Hip thrust \(máquina\)/ }).click()
  await page.getByRole('button', { name: /^Empezar sesión extra/ }).click()
  await page.getByRole('link', { name: /Hip thrust \(máquina\)/ }).click()
  await page.getByRole('button', { name: 'Guardar serie' }).click()
  await page.getByRole('link', { name: '← Sesión' }).click()
  await page.getByRole('button', { name: 'Terminar sesión' }).click()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await expect(page).toHaveURL(/resumen$/)
  await expect(page.getByRole('heading', { name: 'Sesión extra' })).toBeVisible()
  await page.goto('./#/')
  await expect(page.getByText(/\d+ de \d+ sesiones esta semana/)).toHaveText(antes!)
  await page.goto('./#/historial')
  await expect(page.getByText('Sesión extra')).toBeVisible()
})
