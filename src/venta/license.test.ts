import { describe, expect, it } from 'vitest'
import { acceptanceText, accessState, addMonths, findCancel, findCode, findDate, findId, fromBase32, newId, newKeys, paidUntil, prettyId, signCode, toBase32, verifyCode } from './license'
import { parsePanel, withIssued, type Panel } from './panel'

describe('códigos (C-05)', () => {
  it('base32 ida y vuelta', () => {
    for (const n of [0, 1, 2, 5, 65, 66]) { const b = crypto.getRandomValues(new Uint8Array(n)); expect(fromBase32(toBase32(b))).toEqual(b) }
    expect(fromBase32('ILO')).toBeNull()
  })
  it('sirve solo para ese número, esa fecha y esa clave', async () => {
    const mine = await newKeys(), other = await newKeys()
    const code = await signCode(mine.privateKey, 'AB12CD34', '2027-01-31')
    expect(code).toHaveLength(106)
    expect(await verifyCode(mine.publicKey, 'AB12CD34', code)).toBe('2027-01-31')
    expect(await verifyCode(mine.publicKey, 'AB12CD35', code)).toBeNull()
    expect(await verifyCode(other.publicKey, 'AB12CD34', code)).toBeNull()
    expect(await verifyCode('', 'AB12CD34', code)).toBeNull()
    const later = await signCode(mine.privateKey, 'AB12CD34', '2028-01-31')
    expect(await verifyCode(mine.publicKey, 'AB12CD34', later.slice(0, 3) + code.slice(3))).toBeNull() // fecha cambiada, firma vieja
  })
  it('encuentra el código, el número y la fecha dentro del mensaje', async () => {
    const code = await signCode((await newKeys()).privateKey, 'AB12CD34', '2027-01-31')
    expect(findCode(`Listo, hasta el 31/01/2027.\n\nhttps://x.pages.dev/#/activar/${code}`)).toBe(code)
    expect(findCode(` ${code.toLowerCase()} `)).toBe(code)
    expect(findCode(code.slice(1))).toBeNull()
    expect(findId('Hola, mi número es AB12-CD34 y me vence el 26/01/2027.')).toBe('AB12CD34')
    expect(findId('ab12cd34')).toBe('AB12CD34')
    expect(['', 'hola', 'AB12-CD3', 'ILOU-AB12'].map(findId)).toEqual([null, null, null, null])
    expect([findDate('vence el 26/01/2027.'), findDate('31/02/2027'), findDate('nada')]).toEqual(['2027-01-26', null, null])
    for (let i = 0; i < 50; i++) { const id = newId(); expect(findId(`Mi número es ${prettyId(id)}.`)).toBe(id) }
  })
})

it('reconoce los pedidos de baja y no confunde el número de pedido con el del celular', () => {
  const t = 'BAJA DE SERVICIO\nPedido: P-AB12CD\nMi número es ZZ12-CD34.'
  expect(findCancel(t)).toEqual({ kind: 'baja', ref: 'P-AB12CD' })
  expect(findId(t)).toBe('ZZ12CD34')
  expect(findCancel('Arrepentimiento')).toEqual({ kind: 'arrepentimiento', ref: null })
  expect(findCancel('Hola, quiero seguir usando la app. Mi número es ZZ12-CD34')).toBeNull()
})

it('mensaje de aceptación: con nombre, fecha, versión e instalación; al reenviar, sin nombre', () => {
  const base = { app: 'Gorila', id: 'AB12CD34', day: '2026-12-27', version: 1 }
  const t = acceptanceText({ ...base, name: '  Ana   Pérez ' })
  expect(t).toContain('Soy Ana Pérez y acepto los términos y condiciones de Gorila (versión 1), el 27/12/2026.')
  for (const x of ['mayor de 18', 'No tengo una lesión', 'consultar a un médico y a un entrenador', 'voy a parar', 'Cuidar mi salud es mi responsabilidad']) expect(t).toContain(x)
  expect(findId(t)).toBe('AB12CD34')
  expect(findCancel(t)).toBeNull()
  expect(acceptanceText(base)).toMatch(/^Acepto los términos/)
})

describe('fechas de pago', () => {
  it('mes siguiente, aunque no exista el día', () => {
    expect([addMonths('2027-01-31', 1), addMonths('2026-12-27', 1), addMonths('2027-01-15', 12)]).toEqual(['2027-02-28', '2027-01-27', '2028-01-15'])
  })
  it('pagar antes no pierde días; una fecha inventada no regala más que una prueba', () => {
    expect(paidUntil('2027-01-10', 1)).toBe('2027-02-10')
    expect(paidUntil('2027-01-10', 1, { endsOn: '2027-01-20' })).toBe('2027-02-20')
    expect(paidUntil('2027-01-10', 1, { endsOn: '2026-12-20' })).toBe('2027-02-10')
    expect(paidUntil('2027-01-10', 1, { endsOn: '2030-01-01' })).toBe('2027-02-24')
    expect(paidUntil('2027-01-10', 1, { issued: '2027-04-01', endsOn: '2027-01-20' })).toBe('2027-05-01')
    expect(paidUntil('2027-01-10', 1, { issued: '2026-11-01' })).toBe('2027-02-10')
  })
})

describe('prueba y vencimiento', () => {
  const a = { id: 'AB12CD34', start: '2026-11-09', seen: '2026-11-09' }
  it('14 días, 3 de más y se corta', () => {
    expect(accessState(a, '2026-11-09')).toEqual({ state: 'ok', paid: false, endsOn: '2026-11-22', left: 14 })
    expect(accessState(a, '2026-11-22')).toMatchObject({ state: 'ok', left: 1 })
    expect(accessState(a, '2026-11-23')).toMatchObject({ state: 'grace', left: 0 })
    expect(accessState(a, '2026-11-25').state).toBe('grace')
    expect(accessState(a, '2026-11-26').state).toBe('blocked')
  })
  it('pagado, manda la fecha del código si es más tarde que la prueba', () => {
    expect(accessState({ ...a, until: '2027-01-08' }, '2026-12-20')).toMatchObject({ state: 'ok', paid: true, endsOn: '2027-01-08' })
    expect(accessState({ ...a, until: '2026-11-20' }, '2026-11-21')).toMatchObject({ state: 'ok', paid: false, endsOn: '2026-11-22' })
  })
  it('atrasar el reloj o reinstalar con el backup no devuelve la prueba', () => {
    expect(accessState({ ...a, seen: '2026-12-20' }, '2026-11-10').state).toBe('blocked')
    expect(accessState({ ...a, start: '2026-12-20', seen: '2026-12-20' }, '2026-12-20', '2026-11-09').state).toBe('blocked')
    expect(accessState(a, '2026-11-20', '2026-11-15').endsOn).toBe('2026-11-22')
  })
})

it('panel: un renglón por número, y una copia rota no se acepta', async () => {
  const p = parsePanel(JSON.stringify({ format: 'gym-panel', ...(await newKeys()), issued: [] })) as Panel
  const one = withIssued(p, { id: 'AB12CD34', alias: 'Leo', until: '2027-01-01', on: '2026-12-01' })
  const two = withIssued(withIssued(one, { id: 'ZZ12CD34', alias: '', until: '2026-12-30', on: '2026-12-01' }), { id: 'AB12CD34', alias: 'Leo', until: '2027-02-01', on: '2027-01-01' })
  expect(two.issued.map((x) => [x.id, x.until])).toEqual([['ZZ12CD34', '2026-12-30'], ['AB12CD34', '2027-02-01']])
  expect(parsePanel('{"format":"gym-panel"}')).toBeNull()
  expect(parsePanel('x')).toBeNull()
})
