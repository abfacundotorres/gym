import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

test('temas: se elige uno en Ajustes, se aplica, queda al recargar y se puede volver al de siempre', async ({ page }) => {
  await page.goto('./#/ajustes')
  const html = page.locator('html')
  const grupo = page.getByRole('group', { name: 'Tema' })
  await expect(grupo.getByRole('button', { name: 'Oscuro' })).toHaveAttribute('aria-pressed', 'true')
  await expect(html).not.toHaveAttribute('data-theme', /.+/)

  await grupo.getByRole('button', { name: 'Medianoche' }).click()
  await expect(html).toHaveAttribute('data-theme', 'midnight')
  await expect(html).toHaveClass(/dark/)
  await expect(grupo.getByRole('button', { name: 'Medianoche' })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(6, 10, 20)')

  // Persiste, y se aplica antes del primer render (sin destello al abrir).
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'midnight')

  // Un tema claro quita el modo oscuro.
  await grupo.getByRole('button', { name: 'Papel' }).click()
  await expect(html).toHaveAttribute('data-theme', 'paper')
  await expect(html).not.toHaveClass(/dark/)
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(246, 241, 231)')

  // Los de siempre vuelven a no necesitar atributo.
  await grupo.getByRole('button', { name: 'Claro' }).click()
  await expect(html).not.toHaveAttribute('data-theme', /.+/)
  await expect(html).not.toHaveClass(/dark/)
  await grupo.getByRole('button', { name: 'Oscuro' }).click()
  await expect(html).toHaveClass(/dark/)
})

test('temas: el tema elegido queda guardado en los datos (que viajan en el backup)', async ({ page }) => {
  await page.goto('./')
  await page.locator('input[type=file]').setInputFiles(seed)
  await page.getByRole('button', { name: 'Importar', exact: true }).click()
  await page.goto('./#/ajustes')
  await page.getByRole('group', { name: 'Tema' }).getByRole('button', { name: 'Bosque' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest')
  const saved = await page.evaluate(async () => {
    const r = indexedDB.open('gym')
    const db = await new Promise<IDBDatabase>((res) => { r.onsuccess = () => res(r.result) })
    const v = await new Promise<{ value: { theme: string } }>((res) => { const q = db.transaction('settings').objectStore('settings').get('app'); q.onsuccess = () => res(q.result) })
    return v.value.theme
  })
  expect(saved).toBe('forest')
})
