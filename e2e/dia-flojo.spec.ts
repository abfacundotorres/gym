import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('un dia flojo con menos peso no baja la sugerencia de la proxima sesion', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await expect(page.getByText('Hacer otro día')).toBeVisible()
  // Dos sesiones: normal con 25 por mano y, dos días después, una floja con 17,5.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => { const r = indexedDB.open('gym'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
    const tx = db.transaction('sessions', 'readwrite')
    for (const [date, weight, extra] of [['2026-11-06', 25, {}], ['2026-11-08', 17.5, { offDay: true }]] as const)
      tx.objectStore('sessions').put({
        id: `h-${date}`, date, planDayId: 'jueves_full_body', mesocycleId: 'meso-2026-10-19', note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
        items: [{ exerciseId: 'incline_db_press', sets: [1, 2, 3].map((i) => ({ id: `${date}-${i}`, type: 'W', weight, reps: 8 })) }], exerciseIds: ['incline_db_press'], ...extra,
      })
    await new Promise<void>((res) => { tx.oncomplete = () => res() })
    db.close()
  })
  await page.reload()
  await page.getByText('Hacer otro día').click()
  await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press inclinado/ }).click()
  const hoy = page.getByRole('status').filter({ hasText: 'Hoy' }).first()
  await expect(hoy).toContainText('25 por mano')
  await expect(hoy).toContainText('El 08/11 fue un día flojo: se parte de tu última sesión normal (06/11).')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await page.goto('./#/historial/ej/incline_db_press')
  await expect(page.getByText('El 08/11 fue un día flojo: se parte de tu última sesión normal.')).toBeVisible()
})
