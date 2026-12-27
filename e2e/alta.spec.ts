import { expect, test, type Page } from './base'

/** Hasta la lista de planes sugeridos: 3 días (lunes, miércoles y viernes). */
async function hastaPlanes(page: Page, equipo: RegExp) {
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Empezar' })).toBeDisabled()
  await page.getByRole('checkbox', { name: /mayor de 18/ }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  const sig = page.getByRole('button', { name: 'Siguiente' })
  await expect(sig).toBeDisabled()
  await page.getByRole('button', { name: /Ganar masa muscular/ }).click()
  await sig.click()
  await expect(sig).toBeDisabled()
  await page.getByRole('button', { name: '3 días' }).click()
  await sig.click()
  await expect(sig).toBeDisabled()
  await page.getByRole('button', { name: /Recién empiezo/ }).click()
  await page.getByRole('button', { name: equipo }).click()
  await page.getByLabel(/Tu peso/).fill('999')
  await expect(sig).toBeDisabled()
  await page.getByLabel(/Tu peso/).fill('80,5')
  await sig.click()
}

test('alta: responder, retocar el plan propuesto y entrenar', async ({ page }) => {
  await hastaPlanes(page, /Gimnasio completo/)
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0)
  // Con 3 días se ofrecen varios repartos; el recomendado viene elegido.
  const planes = page.getByRole('list', { name: 'Planes sugeridos' })
  await expect(planes.getByRole('button', { name: /Full Body de 3 días · Recomendado/ })).toHaveAttribute('aria-pressed', 'true')
  await planes.getByRole('button', { name: /Push Pull Legs de 3 días/ }).click()
  await page.getByRole('button', { name: 'Ver los ejercicios' }).click()
  const dia1 = page.getByRole('list', { name: 'Plan', exact: true }).locator('> li').first()
  await expect(dia1.getByLabel('Nombre del lunes')).toHaveValue('Empuje')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await planes.getByRole('button', { name: /Full Body de 3 días/ }).click()
  await page.getByRole('button', { name: 'Ver los ejercicios' }).click()
  await expect(dia1.getByLabel('Nombre del lunes')).toHaveValue('Full Body A')

  await dia1.getByRole('button', { name: 'Press de pecho (máquina)', exact: true }).click()
  await dia1.getByRole('group', { name: /Cambiar Press/ }).getByRole('button', { name: 'Press plano (mancuernas)' }).click()
  await dia1.getByRole('button', { name: 'Más series: Press plano (mancuernas)' }).click()
  await expect(dia1.getByRole('button', { name: 'Press de pecho (máquina)', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Usar este plan' }).click()

  // Queda en Hoy con el día de la fecha (lunes) y las pestañas; persiste al recargar.
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Omitir y empezar' }).click()
  await page.getByRole('link', { name: /Press plano/ }).click()
  await page.getByRole('button', { name: 'Más Reps' }).waitFor()
  await page.goto('./#/ajustes')
  await page.getByText('Aviso de responsabilidad').click()
  await expect(page.getByText(/Vos decidís qué hacer/)).toBeVisible()
  await page.goto('./#/peso')
  await expect(page.getByText('80,5').first()).toBeVisible()
  for (const r of ['plan', 'volumen', 'progreso', 'historial', 'semana', 'resumen', 'calibracion', 'diagnostico', 'extra']) {
    await page.goto(`./#/${r}`)
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
    await expect(page.getByText('Algo falló')).toHaveCount(0)
  }
})

test('alta: armarlo a mano exige al menos un ejercicio por dia', async ({ page }) => {
  await hastaPlanes(page, /Solo mancuernas/)
  await page.getByRole('button', { name: 'Atrás' }).click()
  await page.getByRole('button', { name: 'Atrás' }).click()
  const dias = page.getByRole('group', { name: 'Días', exact: true })
  for (const d of ['Mié', 'Vie']) await dias.getByRole('button', { name: d, exact: true }).click()
  await expect(page.getByRole('button', { name: '1 día', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Lo armo yo' }).click()
  await expect(page.getByRole('button', { name: 'Falta completar días' })).toBeDisabled()
  await page.getByLabel('Nombre del lunes').fill('Mi día')
  await page.getByRole('button', { name: '+ Sumar ejercicio' }).click()
  await expect(page.getByRole('button', { name: /máquina|barra/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Press plano (mancuernas)', exact: true }).click()
  await page.getByRole('group', { name: 'Músculo' }).getByRole('button', { name: 'Cuádriceps' }).click()
  await page.getByRole('button', { name: 'Zancadas (mancuernas)', exact: true }).click()
  await page.getByRole('button', { name: 'Listo' }).click()

  // Volver con cambios hechos avisa antes de perderlos.
  page.once('dialog', (d) => void d.dismiss())
  await page.getByRole('button', { name: 'Atrás' }).click()
  await page.getByRole('button', { name: 'Usar este plan' }).click()
  await page.goto('./#/plan')
  await expect(page.getByRole('heading', { name: 'Mi día' })).toBeVisible()
})

test('alta: entra en 320 px, con nombres y objetivos tactiles', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const medir = async (paso: string) => {
    const r = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: [...document.querySelectorAll<HTMLElement>('button, input:not([type=file])')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.height < 43.5 || b.width < 43.5) }).map((e) => e.textContent),
    }))
    expect(r, paso).toEqual({ over: 0, small: [] })
  }
  await page.goto('./')
  await expect(page.getByRole('note')).toContainText('nstal')
  await medir('bienvenida')
  await hastaPlanes(page, /Barra en casa/)
  await medir('planes')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await medir('como entrenas')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await medir('dias')
  await page.getByRole('button', { name: 'Atrás' }).click()
  await medir('objetivo')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Ver los ejercicios' }).click()
  await page.getByRole('button', { name: '+ Sumar ejercicio' }).first().click()
  await medir('plan')
})
