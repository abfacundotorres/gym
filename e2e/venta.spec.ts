import type { Browser, Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { expect, test } from './base'

test.use({ baseURL: 'http://localhost:4176/gym/' })
const PANEL = fileURLToPath(new URL('./fixtures/panel-de-prueba.json', import.meta.url))

async function device(browser: Browser, baseURL: string, day: string): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })
  await ctx.route('https://wa.me/**', (r) => r.fulfill({ body: 'WhatsApp' }))
  const p = await ctx.newPage()
  p.on('dialog', (d) => void d.accept())
  await p.clock.install({ time: new Date(`${day}T10:00:00`) })
  return p
}
async function medir(p: Page, donde: string) {
  const r = await p.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type=file]), summary, textarea')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height < 43.5 }).map((e) => e.textContent),
  }))
  expect(r, donde).toEqual({ over: 0, small: [] })
}
async function volver(p: Page, day: string) {
  await p.clock.setFixedTime(new Date(`${day}T10:00:00`))
  await p.goto('./#/')
  await p.reload()
}
async function alta(p: Page) {
  await p.goto('./')
  await expect(p.getByRole('heading', { name: 'Bienvenido' })).toBeVisible()
  await expect(p.getByText(/14 días|8\.000|nstalar/)).toHaveCount(0)
  await expect(p.getByRole('link', { name: /Botón de/ })).toHaveCount(0)
  await expect(p).toHaveTitle('Gorila')
  expect(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim())).toBe('#ff6400')
  await expect(p.getByText('Gorila', { exact: true })).toBeVisible()
  expect(await p.locator('img[src="icons/icon.svg"]').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  expect(await p.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).short_name)).toBe('Gorila')
  await expect(p.getByText(/código de entrenador/)).toHaveCount(0)
  await expect(p.getByRole('button', { name: 'Ya tengo un backup' })).toHaveCount(0)
  await medir(p, 'bienvenida')
  await p.getByRole('button', { name: 'Continuar' }).click()
  await medir(p, 'aceptar')
  const terminos = p.getByRole('button', { name: 'Términos y condiciones' })
  await expect(p.getByText('La app es un registro de lo que hacés.')).toHaveCount(0)
  await terminos.click()
  await expect(p.getByText('La app es un registro de lo que hacés.')).toBeVisible()
  await expect(p.getByText(/Después son \$8\.000 por mes/)).toBeVisible()
  await expect(p.getByRole('link', { name: 'Botón de arrepentimiento' })).toBeVisible()
  await expect(p.getByText(/no manda tus entrenamientos a ningún lado/)).toBeVisible()
  await medir(p, 'condiciones al entrar')
  await expect(p.getByRole('button', { name: 'Sí, acepto' })).toBeDisabled()
  await p.getByLabel('Tu nombre y apellido').fill('Ana Pérez')
  await medir(p, 'con nombre')
  const abre = p.waitForEvent('popup')
  await p.getByRole('link', { name: 'Sí, acepto' }).click()
  const chat = await abre
  await chat.waitForURL(/wa\.me/)
  const mensaje = new URL(chat.url()).searchParams.get('text')!
  await chat.close()
  expect(mensaje).toContain('Soy Ana Pérez y acepto los términos y condiciones de Gorila (versión 1)')
  // El número del mensaje es el que queda, y el nombre no se guarda.
  const guardado = await p.evaluate(() => localStorage.getItem('gym.acceso')!)
  expect(mensaje.replace('-', '')).toContain((JSON.parse(guardado) as { id: string }).id)
  expect(guardado).not.toContain('Ana')
  await medir(p, 'objetivo')
  await p.getByRole('button', { name: /Ganar masa muscular/ }).click()
  await p.getByRole('button', { name: 'Siguiente' }).click()
  await p.getByRole('button', { name: '3 días' }).click()
  await p.getByRole('button', { name: 'Siguiente' }).click()
  await p.getByRole('button', { name: /Recién empiezo/ }).click()
  await p.getByRole('button', { name: /Gimnasio completo/ }).click()
  await p.getByRole('button', { name: 'Siguiente' }).click()
  await expect(p.getByRole('note')).toContainText('No entrenes sin esa supervisión')
  await medir(p, 'planes')
  // Leer los términos en el medio del alta no pierde las respuestas.
  await terminos.click()
  await expect(p.getByText('La app es un registro de lo que hacés.')).toBeVisible()
  await terminos.click()
  await p.getByRole('button', { name: 'Ver los ejercicios' }).click()
  await expect(p.getByRole('note')).toContainText('Son planes sugeridos')
  await p.getByRole('button', { name: 'Usar este plan' }).click()
  await expect(p.getByRole('button', { name: 'Empezar' })).toBeVisible()
}

test('particular: un mes gratis, se corta, paga, pone el código y sigue; el código no sirve en otro celular', async ({ browser, baseURL }) => {
  const cliente = await device(browser, baseURL!, '2026-11-09'), facu = await device(browser, baseURL!, '2026-11-30'), otro = await device(browser, baseURL!, '2026-11-30')
  const requests: string[] = []
  cliente.on('request', (r) => { if (!r.url().startsWith('http://localhost:4176/') && !/^(data|blob):/.test(r.url())) requests.push(r.url()) })
  await alta(cliente)
  await expect(cliente.getByRole('link', { name: /prueba gratis/ })).toHaveCount(0)

  await volver(cliente, '2026-11-22')
  await expect(cliente.getByRole('link', { name: /Tu prueba gratis termina hoy/ })).toBeVisible()
  await volver(cliente, '2026-11-25')
  await expect(cliente.getByRole('link', { name: /venció el 22\/11\/2026/ })).toBeVisible()
  await expect(cliente.getByRole('button', { name: 'Empezar' })).toBeVisible()

  // Cortado: tampoco por la sesión extra; los datos siguen a mano.
  await volver(cliente, '2026-11-30')
  await expect(cliente.getByRole('heading', { name: 'Se terminó la prueba' })).toBeVisible()
  await expect(cliente.getByRole('button', { name: 'Empezar' })).toHaveCount(0)
  await medir(cliente, 'cortado')
  const numero = (await cliente.getByTestId('numero').textContent())!
  await cliente.goto('./#/extra')
  await expect(cliente.getByRole('heading', { name: 'Se terminó la prueba' })).toBeVisible()
  await cliente.goto('./#/ajustes')
  await expect(cliente.getByRole('button', { name: 'Exportar JSON' })).toBeVisible()
  // Atrasar el reloj no lo destraba.
  await volver(cliente, '2026-11-20')
  await expect(cliente.getByRole('heading', { name: 'Se terminó la prueba' })).toBeVisible()
  await volver(cliente, '2026-11-30')

  // Quien cobra: recupera su clave, pega el mensaje y arma el código.
  await facu.goto('./#/panel')
  await facu.locator('input[type=file]').setInputFiles(PANEL)
  await expect(facu.getByText('Panel recuperado.')).toBeVisible()
  await expect(facu.getByRole('alert')).toHaveCount(0)
  await facu.getByLabel('Pegá el mensaje o el número').fill(`Hola, mi número es ${numero} y me venció el 22/11/2026.`)
  await facu.getByLabel(/Apodo/).fill('Leo')
  await medir(facu, 'panel')
  await facu.getByRole('button', { name: 'Crear código hasta el 30/12/2026' }).click()
  const mensaje = (await facu.getByTestId('mensaje').textContent())!
  await expect(facu.getByRole('list', { name: 'Códigos dados' })).toContainText('Leo')
  await expect(facu.getByText(/1 al día · \$8\.000/)).toBeVisible()
  await facu.reload()
  await expect(facu.getByRole('list', { name: 'Códigos dados' })).toContainText('30/12/2026')

  await alta(otro)
  await otro.goto('./#/activar')
  await otro.getByLabel(/Pegá el código/).fill(mensaje)
  await otro.getByRole('button', { name: 'Activar' }).click()
  await expect(otro.getByRole('alert')).toContainText('no es para esta instalación')

  // Pega el mensaje entero, sin internet.
  await cliente.context().setOffline(true)
  await cliente.getByLabel(/Pegá el código/).fill(mensaje)
  await cliente.getByRole('button', { name: 'Activar' }).click()
  await expect(cliente.getByRole('button', { name: 'Empezar' })).toBeVisible()
  await cliente.context().setOffline(false)
  await cliente.reload()
  await expect(cliente.getByRole('button', { name: 'Empezar' })).toBeVisible()
  await volver(cliente, '2027-01-04')
  await expect(cliente.getByRole('heading', { name: 'Se terminó tu mes' })).toBeVisible()
  expect(requests).toEqual([])
})

test('particular: sin macros ni entrenadores, con condiciones y el código por link', async ({ browser, baseURL }) => {
  const p = await device(browser, baseURL!, '2026-11-09')
  await alta(p)
  await p.goto('./#/plan')
  await expect(p.getByRole('link', { name: 'Armar un plan nuevo' })).toBeVisible()
  await expect(p.getByRole('link', { name: 'Comida y macros' })).toHaveCount(0)
  await p.goto('./#/peso')
  await p.getByLabel('Peso (kg)').fill('80')
  await p.getByRole('button', { name: 'Guardar peso' }).click()
  await expect(p.getByText(/Proteína|Calorías/)).toHaveCount(0)
  for (const ruta of ['comida', 'alumnos', 'unirme']) {
    await p.goto(`./#/${ruta}`)
    await expect(p.getByRole('heading', { name: /macros|Alumnos/ })).toHaveCount(0)
  }
  await p.goto('./#/ajustes')
  await expect(p.getByRole('heading', { name: 'Entrenador' })).toHaveCount(0)
  await p.getByRole('link', { name: 'Términos y condiciones' }).click()
  await expect(p.getByText('no manda tus entrenamientos a ningún lado')).toBeVisible()
  await medir(p, 'condiciones')
  await expect(p.getByRole('link', { name: 'Mandar de nuevo mi aceptación' })).toHaveAttribute('href', /wa\.me.*Acepto/)
  await p.goto(`./#/activar/${'A'.repeat(106)}`)
  await expect(p.getByLabel(/Pegá el código/)).toHaveValue('A'.repeat(106))
  await expect(p.getByText(/Prueba gratis de 14 días: hasta el 22\/11\/2026/)).toBeVisible()
  await medir(p, 'activar')

  // Un panel nuevo avisa que falta publicar su clave.
  await p.goto('./#/panel')
  await p.getByRole('button', { name: 'Crear mi clave' }).click()
  await expect(p.getByRole('alert')).toContainText('usa otra clave')
  await expect(p.getByTestId('clave')).toHaveText(/^[0-9A-Z]{104}$/)
})

test('particular: débito automático o mes a mes, y los botones de baja y arrepentimiento de punta a punta', async ({ browser, baseURL }) => {
  const cliente = await device(browser, baseURL!, '2026-11-09'), facu = await device(browser, baseURL!, '2026-11-09')
  await alta(cliente)
  await expect(cliente.getByRole('link', { name: 'Botón de baja de servicio' })).toBeVisible()

  await cliente.goto('./#/activar')
  await expect(cliente.getByRole('button', { name: 'Copiar alias: alias.de.prueba' })).toBeVisible()
  await expect(cliente.getByText('No se renueva solo')).toBeVisible()
  await cliente.getByRole('button', { name: 'Débito automático' }).click()
  await expect(cliente.getByRole('link', { name: 'Suscribirme en Mercado Pago' })).toHaveAttribute('href', 'https://www.mercadopago.com.ar/subscriptions/prueba')
  await expect(cliente.getByRole('button', { name: /Copiar alias/ })).toHaveCount(0)
  await medir(cliente, 'débito')
  const wa = async () => new URL((await cliente.getByRole('link', { name: 'Mandar por WhatsApp' }).getAttribute('href'))!).searchParams.get('text')!
  const pedido = await wa()
  expect(pedido).toContain('pago con débito automático')

  await facu.goto('./#/panel')
  await facu.locator('input[type=file]').setInputFiles(PANEL)
  await facu.getByLabel('Pegá el mensaje o el número').fill(pedido)
  await expect(facu.getByText(/haya entrado el débito/)).toBeVisible()
  await facu.getByRole('button', { name: 'Crear código hasta el 22/12/2026' }).click()
  await expect(facu.getByRole('list', { name: 'Códigos dados' })).toContainText('débito')

  await cliente.getByLabel(/Pegá el código/).fill((await facu.getByTestId('mensaje').textContent())!)
  await cliente.getByRole('button', { name: 'Activar' }).click()
  await expect(cliente.getByText('Listo: activa hasta el 22/12/2026.')).toBeVisible()
  await cliente.reload()
  await expect(cliente.getByText(/no pagues de nuevo/)).toBeVisible()
  await cliente.getByRole('button', { name: 'Mes a mes' }).click()
  await expect(cliente.getByRole('button', { name: /Copiar alias/ })).toBeVisible()

  // Baja: el panel no ofrece un código, arma la respuesta y deja de marcarlo como débito.
  await cliente.getByRole('link', { name: 'Botón de baja de servicio' }).click()
  await expect(cliente.getByRole('heading', { name: 'Baja de servicio' })).toBeVisible()
  await medir(cliente, 'baja')
  const baja = await wa()
  const ref = baja.match(/P-\w{6}/)![0]
  await facu.getByLabel('Pegá el mensaje o el número').fill(baja)
  await expect(facu.getByRole('button', { name: /Crear código/ })).toHaveCount(0)
  await medir(facu, 'panel con baja')
  await facu.getByRole('button', { name: /armar la respuesta/ }).click()
  await expect(facu.getByTestId('mensaje')).toContainText(`${ref}. Queda hecha: no se te cobra más. Podés usar la app hasta el 22/12/2026.`)
  await expect(facu.getByRole('list', { name: 'Códigos dados' })).not.toContainText('débito')

  await cliente.goto('./#/arrepentimiento')
  await expect(cliente.getByTestId('pedido')).toContainText('pido la devolución del dinero')
  await cliente.goto('./#/')
  await expect(cliente.getByRole('button', { name: 'Empezar' })).toBeVisible()
})

test('particular: sin "Sí, acepto" no se entra por ningún lado ni empieza la prueba', async ({ browser, baseURL }) => {
  const p = await device(browser, baseURL!, '2026-11-09')
  for (const ruta of ['', 'plan', 'plan/armar', 'historial', 'ajustes', 'peso', 'extra', 'ejercicios', 'sesion/x', 'activar', `activar/${'A'.repeat(106)}`]) {
    await p.goto(`./#/${ruta}`)
    await expect(p.getByRole('heading', { name: 'Bienvenido' }), ruta).toBeVisible()
    await expect(p.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0)
    await expect(p.locator('input[type=file]')).toHaveCount(0)
  }
  await p.getByRole('button', { name: 'Continuar' }).click()
  await p.getByRole('button', { name: 'Volver' }).click()
  await expect(p.getByRole('heading', { name: 'Bienvenido' })).toBeVisible()
  expect(await p.evaluate(() => localStorage.getItem('gym.acceso'))).toBeNull()
  // La baja se puede pedir igual, sin número.
  await p.getByRole('button', { name: 'Términos y condiciones' }).click()
  await p.getByRole('link', { name: 'Botón de baja de servicio' }).click()
  await expect(p.getByTestId('pedido')).not.toContainText('Mi número')

  // Acepta nueve días después: los 14 días corren desde ahí, y no se vuelve a preguntar.
  await volver(p, '2026-11-18')
  await alta(p)
  await p.reload()
  await expect(p.getByRole('button', { name: 'Empezar' })).toBeVisible()
  await p.goto('./#/activar')
  await expect(p.getByText(/hasta el 01\/12\/2026/)).toBeVisible()
  for (const ruta of ['', 'historial', 'volumen', 'plan', 'ajustes', 'peso', 'activar']) {
    await p.goto(`./#/${ruta}`)
    await expect(p.getByRole('button', { name: 'Términos y condiciones' }), ruta).toBeVisible()
  }
  await expect(p.getByRole('link', { name: 'Botón de arrepentimiento' })).toBeVisible()
  await p.goto('./#/plan/armar')
  await expect(p.getByRole('note')).toContainText('Son planes sugeridos')
})
