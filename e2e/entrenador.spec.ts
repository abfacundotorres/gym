import type { Browser, Page } from '@playwright/test'
import { expect, test } from './base'

// Contra la versión comercial como se publica: sin código no se entrena.
test.use({ baseURL: 'http://localhost:4175/gym/' })

const API = 'http://localhost:8787/api'
const admin = async (method: string, path: string, body: object) =>
  (await (await fetch(`${API}/admin/${path}`, { method, headers: { 'x-admin-secret': 'secreto-de-e2e-largo' }, body: JSON.stringify(body) })).json()) as { id: string; code: string }
const trainerCode = async (name: string) => (await admin('POST', 'trainers', { name, maxAthletes: 30 })).code
async function device(browser: Browser, baseURL: string): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  const p = await ctx.newPage()
  await p.clock.install({ time: new Date('2026-11-09T10:00:00') })
  return p
}
async function medir(p: Page, donde: string) {
  const r = await p.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type=file]), summary')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.height < 43.5 || b.width < 43.5) }).map((e) => e.textContent),
  }))
  expect(r, donde).toEqual({ over: 0, small: [] })
}
async function entrar(p: Page, code: string) {
  await p.goto('./#/unirme')
  await p.getByLabel('Código').fill(code)
  await p.getByRole('button', { name: 'Entrar como entrenador' }).click()
  await expect(p.getByRole('heading', { name: 'Alumnos', exact: true })).toBeVisible()
}
async function invitar(p: Page, name: string): Promise<string> {
  await p.getByLabel('Sumar alumno').fill(name)
  await p.getByRole('button', { name: 'Crear invitación' }).click()
  await expect(p.getByRole('heading', { name: `Invitación para ${name}` })).toBeVisible()
  return (await p.getByTestId('codigo').textContent())!
}

test('entrenador y alumno: invitar, mandar el plan, entrenar sin internet y verlo del otro lado', async ({ browser, baseURL }) => {
  const coach = await device(browser, baseURL!), leo = await device(browser, baseURL!)
  await entrar(coach, await trainerCode('Caro'))
  const code = await invitar(coach, 'Leo')
  await medir(coach, 'alumnos')

  // El entrenador arma el plan antes de que el alumno se conecte.
  await coach.getByRole('list', { name: 'Alumnos' }).getByRole('link', { name: /Leo/ }).click()
  await coach.getByRole('link', { name: 'Armar plan' }).click()
  for (const d of ['Lun', 'Jue']) await coach.getByRole('group', { name: 'Días' }).getByRole('button', { name: d, exact: true }).click()
  await expect(coach.getByRole('button', { name: 'Falta completar días' })).toBeDisabled()
  await coach.getByRole('button', { name: 'Proponer para 2 días' }).click()
  const dia = coach.getByRole('list', { name: 'Plan', exact: true }).locator('> li').first()
  await dia.getByRole('button', { name: /^Press banca plano/ }).click()
  await coach.getByLabel(/Reps mínimas: Press banca/).fill('5')
  await coach.getByLabel(/Reps máximas: Press banca/).fill('7')
  await medir(coach, 'plan')
  await dia.getByRole('button', { name: '+ Sumar ejercicio' }).click()
  await dia.getByRole('button', { name: 'Crear otro de pecho' }).click()
  await dia.getByLabel('Nombre del ejercicio nuevo').fill('Cruce raro de Caro')
  await dia.getByRole('button', { name: 'Crear y sumar' }).click()
  await coach.getByRole('button', { name: 'Mandar a Leo' }).click()
  await expect(coach.getByText('enviado, sin usar')).toBeVisible()

  // El alumno abre la invitación con la app vacía.
  await leo.goto(`./#/unirme/${code}`)
  const conectar = leo.getByRole('button', { name: 'Conectar y compartir mis sesiones' })
  await expect(leo.getByText('Qué va a ver tu entrenador')).toBeVisible()
  await expect(conectar).toBeDisabled()
  await leo.getByRole('checkbox', { name: /mayor de 18/ }).click()
  await medir(leo, 'unirme')
  await conectar.click()
  await expect(leo.getByRole('heading', { name: 'Caro te mandó un plan' })).toBeVisible()
  await leo.getByRole('button', { name: 'Usar este plan' }).click()

  // Entrena sin internet: se guarda y se manda solo al volver.
  await leo.getByRole('button', { name: 'Empezar', exact: true }).waitFor()
  await leo.context().setOffline(true)
  await leo.getByRole('button', { name: 'Empezar', exact: true }).click()
  await leo.getByRole('button', { name: 'Omitir y empezar' }).click()
  await expect(leo.getByRole('link', { name: /Cruce raro de Caro/ })).toBeVisible()
  await leo.getByRole('link', { name: /Press banca plano/ }).click()
  await leo.getByRole('button', { name: /^Más Peso \(/ }).click()
  await leo.getByRole('button', { name: 'Más Reps', exact: true }).click()
  await leo.getByRole('button', { name: 'Guardar serie' }).click()
  await leo.getByRole('link', { name: '← Sesión' }).click()
  leo.on('dialog', (d) => void d.accept())
  await leo.getByRole('button', { name: 'Terminar sesión' }).click()
  await leo.getByRole('button', { name: 'Terminar', exact: true }).click()
  await expect(leo).toHaveURL(/resumen/)
  await leo.context().setOffline(false)

  await expect(async () => {
    await leo.clock.runFor(2000)
    await coach.reload()
    await expect(coach.getByText('lo está usando')).toBeVisible({ timeout: 2000 })
    await expect(coach.getByRole('list', { name: 'Sesiones' }).getByText('09/11')).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 30_000 })
  await coach.getByRole('list', { name: 'Sesiones' }).getByText('09/11').click()
  await expect(coach.getByRole('list', { name: 'Sesiones' }).getByText('Press banca plano (barra)')).toBeVisible()
  await medir(coach, 'alumno')

  // Sacarlo desconecta el celular del alumno, que conserva todo.
  coach.on('dialog', (d) => void d.accept())
  await coach.getByRole('button', { name: 'Sacar alumno' }).click()
  await expect(coach.getByText('Sumá a tu primer alumno')).toBeVisible()
  await leo.goto('./#/ajustes')
  await leo.getByRole('button', { name: 'Enviar ahora' }).click()
  await expect(leo.getByText(/ya no está conectado/)).toBeVisible()
  await leo.goto('./#/historial')
  await expect(leo.getByRole('link', { name: /Cuerpo completo A/ }).first()).toBeVisible()
})

test('entrenador: copiar el plan de un alumno a otro', async ({ browser, baseURL }) => {
  const coach = await device(browser, baseURL!)
  await entrar(coach, await trainerCode('Dani'))
  await invitar(coach, 'Uno')
  await invitar(coach, 'Dos')
  const lista = coach.getByRole('list', { name: 'Alumnos' })
  await lista.getByRole('link', { name: /Uno/ }).click()
  await coach.getByRole('link', { name: 'Armar plan' }).click()
  await coach.getByRole('group', { name: 'Días' }).getByRole('button', { name: 'Mar', exact: true }).click()
  await coach.getByRole('button', { name: 'Proponer para 1 día' }).click()
  await coach.getByLabel('Nombre del martes').fill('Día de Uno')
  await coach.getByRole('button', { name: 'Mandar a Uno' }).click()
  await coach.getByRole('link', { name: '← Alumnos' }).click()
  await lista.getByRole('link', { name: /Dos/ }).click()
  await coach.getByRole('link', { name: 'Armar plan' }).click()
  await coach.getByText('Copiar el plan de otro alumno').click()
  await coach.getByRole('button', { name: 'Uno', exact: true }).click()
  await expect(coach.getByLabel('Nombre del martes')).toHaveValue('Día de Uno')
  await coach.getByRole('button', { name: 'Mandar a Dos' }).click()
  await expect(coach.getByText('Día de Uno')).toBeVisible()
})

test('sin entrenador la app no hace ningun pedido a la API', async ({ page }) => {
  const api: string[] = []
  page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/api')) api.push(r.url()) })
  for (const r of ['', 'ajustes', 'alumnos', 'alumnos/x', 'alumnos/x/plan', 'unirme']) { await page.goto(`./#/${r}`); await page.waitForTimeout(300) }
  await page.clock.runFor(5000)
  expect(api).toEqual([])
})

test('si el gimnasio no paga, el alumno no puede empezar sesiones pero conserva sus datos; al pagar sigue', async ({ browser, baseURL }) => {
  const gym = await admin('POST', 'trainers', { name: 'Gimnasio Sur', maxAthletes: 30 })
  const coach = await device(browser, baseURL!), leo = await device(browser, baseURL!)

  // Sin código la app no deja empezar.
  await leo.goto('./')
  await expect(leo.getByText(/necesitás el código/)).toBeVisible()
  await expect(leo.getByRole('button', { name: 'Empezar' })).toHaveCount(0)

  await entrar(coach, gym.code)
  const code = await invitar(coach, 'Leo')
  await coach.getByRole('list', { name: 'Alumnos' }).getByRole('link', { name: /Leo/ }).click()
  await coach.getByRole('link', { name: 'Armar plan' }).click()
  await coach.getByRole('group', { name: 'Días' }).getByRole('button', { name: 'Lun', exact: true }).click()
  await coach.getByRole('button', { name: 'Proponer para 1 día' }).click()
  await coach.getByRole('button', { name: 'Mandar a Leo' }).click()
  await expect(coach.getByText('enviado, sin usar')).toBeVisible()
  await leo.goto(`./#/unirme/${code}`)
  await leo.getByRole('checkbox', { name: /mayor de 18/ }).click()
  await leo.getByRole('button', { name: 'Conectar y compartir mis sesiones' }).click()
  await leo.getByRole('button', { name: 'Usar este plan' }).click()
  const empezar = leo.getByRole('button', { name: 'Empezar', exact: true })
  await expect(empezar).toBeVisible()

  // Venció hace unos días: corre la gracia, el alumno no se entera y el entrenador sí.
  await admin('PATCH', `trainers/${gym.id}`, { paidUntil: Date.now() - 2 * 86_400_000 })
  await coach.goto('./#/alumnos')
  await coach.reload()
  await expect(coach.getByRole('alert')).toContainText('Tu cuenta venció')

  // Se terminó la gracia.
  await admin('PATCH', `trainers/${gym.id}`, { paidUntil: Date.now() - 30 * 86_400_000 })
  await leo.reload()
  await leo.clock.runFor(2000)
  await expect(leo.getByRole('heading', { name: 'Entrenamiento en pausa' })).toBeVisible()
  await expect(empezar).toHaveCount(0)
  await medir(leo, 'en pausa')
  await leo.goto('./#/extra')
  await expect(leo.getByRole('heading', { name: 'Entrenamiento en pausa' })).toBeVisible()
  await leo.goto('./#/ajustes')
  await expect(leo.getByRole('button', { name: 'Exportar JSON' })).toBeVisible()
  await coach.reload()
  await expect(coach.getByRole('alert')).toContainText('no está activa')

  // Paga y vuelve solo.
  await admin('PATCH', `trainers/${gym.id}`, { paidUntil: Date.now() + 30 * 86_400_000 })
  await leo.goto('./#/')
  await leo.getByRole('button', { name: 'Volver a revisar' }).click()
  await expect(empezar).toBeVisible()

  // Desconectarse no sirve para esquivar el corte.
  leo.on('dialog', (d) => void d.accept())
  await leo.goto('./#/ajustes')
  await leo.getByRole('button', { name: 'Desconectar' }).click()
  await expect(leo.getByText('Listo, desconectado.')).toBeVisible()
  await leo.goto('./#/')
  await expect(leo.getByRole('link', { name: 'Poner mi código' })).toBeVisible()
})
