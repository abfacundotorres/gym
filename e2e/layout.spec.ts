import { expect, test } from './base'
import { fileURLToPath } from 'node:url'

const seed = fileURLToPath(new URL('../src/data/__fixtures__/seed.fixture.json', import.meta.url))

// Pantallas chicas: sin desborde horizontal, todos los controles con nombre y objetivos táctiles razonables.
for (const [width, height] of [[375, 667], [320, 568]] as const) {
  test(`layout a ${width}px: sin desborde, con nombres y objetivos táctiles`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await page.locator('input[type=file]').setInputFiles(seed)
    await page.getByRole('button', { name: 'Importar', exact: true }).click()
    // Con una molestia activa, para medir también los avisos y propuestas de zona (D-76, D-77).
    await page.getByRole('button', { name: 'Anotar una molestia' }).click()
    await page.getByRole('group', { name: 'Zona', exact: true }).getByRole('button', { name: 'Cuello', exact: true }).click()
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    // Siempre el mismo día (el jueves): "el de hoy" cambia con el calendario y los domingos o días libres ni existe.
    await page.getByText('Hacer otro día').click()
    await page.getByRole('button', { name: 'Entrenamiento 3 (Full body)' }).click()
    await page.getByRole('button', { name: 'Empezar' }).click()
    await page.getByRole('button', { name: 'Omitir y empezar' }).click()
    await expect(page.getByRole('button', { name: 'Terminar sesión' })).toBeVisible()
    const session = await page.evaluate(() => location.hash)
    // Superserie: la pantalla del grupo también tiene que entrar en pantallas chicas.
    await page.getByRole('button', { name: 'Hacer superserie' }).click()
    for (const n of [/Vuelos laterales/, /Deltoide posterior/, /Curl inclinado/]) await page.getByRole('checkbox', { name: n }).click()
    await page.getByRole('button', { name: 'Agrupar (3)' }).click()
    await expect(page.getByRole('heading', { name: 'Superserie' })).toBeVisible()
    const grupo = await page.evaluate(() => location.hash)

    const routes = ['#/', session, `${session}/1`, grupo, '#/historial', '#/historial?ver=ejercicios', '#/historial/ej/incline_db_press', '#/volumen', '#/resumen', '#/calibracion', '#/plan', '#/peso', '#/comida', '#/plan/armar', '#/plan/dia', '#/ejercicios', '#/ejercicios/pulldown_neutral', '#/ajustes']
    const problems: string[] = []
    for (const hash of routes) {
      await page.goto(`./${hash}`)
      await page.waitForTimeout(250)
      // En el Plan se abre un panel de variantes (el más largo) para medirlo también.
      if (hash === '#/plan') await page.getByRole('button', { name: /Variantes/ }).first().click()
      // En Ajustes se abre el panel de reglas (el más largo) para medirlo también.
      if (hash === '#/ajustes') await page.getByText('Reglas del motor: vuelta, avisos y deload').click()
      const r = await page.evaluate(() => {
        const visible = (el: Element) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
        const noName: string[] = []
        const small: string[] = []
        for (const el of document.querySelectorAll<HTMLElement>('button, a[href], input:not([type=hidden]):not([type=checkbox]), select, textarea, summary')) {
          if (!visible(el)) continue
          const b = el.getBoundingClientRect()
          const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim() || (el as HTMLInputElement).labels?.[0]?.textContent?.trim() || ''
          if (!label) noName.push(el.outerHTML.slice(0, 60))
          if (b.height < 44 || b.width < 24) small.push(`${label.slice(0, 24)} ${Math.round(b.width)}x${Math.round(b.height)}`)
        }
        return { noName, small, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
      })
      if (r.overflow > 0) problems.push(`${hash}: desborda ${r.overflow}px`)
      for (const n of r.noName) problems.push(`${hash}: sin nombre ${n}`)
      for (const s of r.small) problems.push(`${hash}: objetivo chico ${s}`)
    }
    expect(problems).toEqual([])
  })
}
