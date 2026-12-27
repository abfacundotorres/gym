import { addDays, daysBetween, parseISODate, toISODate, type ISODate } from '../engine/dates'

/**
 * Acceso pago sin servidor (C-05). Cada instalación tiene un número al azar; quien cobra firma "ese número, hasta tal día" con una clave
 * privada que solo está en su panel, y la app lo comprueba sin internet con la clave pública. Un código no sirve en otro celular.
 */
export const TRIAL_DAYS = 14
/** Días de más después del vencimiento, para que un pago cargado a mano no deje a nadie sin entrenar. */
export const GRACE_DAYS = 3
export const WARN_DAYS = 5
/** Subirla si cambia el sentido de las condiciones: se vuelven a pedir. */
export const TERMS_VERSION = 1

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // base32 de Crockford: sin I, L, O ni U
const ID_LENGTH = 8
const EPOCH: ISODate = '2020-01-01'
const CODE_LENGTH = 106 // 2 bytes de fecha + 64 de firma, en base32

export function toBase32(bytes: Uint8Array): string {
  let out = '', buf = 0, bits = 0
  for (const b of bytes) {
    buf = (buf << 8) | b
    bits += 8
    while (bits >= 5) { bits -= 5; out += ALPHABET[(buf >> bits) & 31] }
    buf &= (1 << bits) - 1
  }
  return bits ? out + ALPHABET[(buf << (5 - bits)) & 31] : out
}
export function fromBase32(text: string): Uint8Array<ArrayBuffer> | null {
  const out: number[] = []
  let buf = 0, bits = 0
  for (const c of text) {
    const v = ALPHABET.indexOf(c)
    if (v < 0) return null
    buf = (buf << 5) | v
    bits += 5
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255) }
    buf &= (1 << bits) - 1
  }
  return new Uint8Array(out)
}

export const newId = (): string => [...crypto.getRandomValues(new Uint8Array(ID_LENGTH))].map((b) => ALPHABET[b & 31]).join('')
export const prettyId = (id: string): string => `${id.slice(0, 4)}-${id.slice(4)}`
/** Busca el número en un texto (el mensaje entero de WhatsApp o el número solo). */
export function findId(text: string): string | null {
  const m = text.toUpperCase().match(/(?<![0-9A-Z])([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{4})(?![0-9A-Z-])/) ?? text.trim().toUpperCase().match(/^([0-9A-HJKMNP-TV-Z]{4})([0-9A-HJKMNP-TV-Z]{4})$/)
  return m ? m[1]! + m[2]! : null
}
/** Busca el código en un texto: solo, dentro del link o del mensaje entero. */
export const findCode = (text: string): string | null => text.toUpperCase().match(new RegExp(`(?<![0-9A-Z])[0-9A-Z]{${CODE_LENGTH}}(?![0-9A-Z])`))?.[0] ?? null
/** Pedidos de baja y arrepentimiento (C-07): la app los arma con este título y el panel los reconoce para no contestar con un código. */
export type CancelKind = 'baja' | 'arrepentimiento'
export const REQUEST_TITLE: Record<CancelKind, string> = { baja: 'BAJA DE SERVICIO', arrepentimiento: 'ARREPENTIMIENTO' }
export function findCancel(text: string): { kind: CancelKind; ref: string | null } | null {
  const kind = (Object.keys(REQUEST_TITLE) as CancelKind[]).find((k) => text.toUpperCase().includes(REQUEST_TITLE[k]))
  return kind ? { kind, ref: text.toUpperCase().match(/P-[0-9A-Z]{6}(?![0-9A-Z])/)?.[0] ?? null } : null
}
/** Así dice el mensaje de quien paga con débito. */
export const AUTO_TEXT = 'pago con débito automático'
/** Lo que manda el cliente por WhatsApp al aceptar (C-11). Sin nombre cuando se reenvía: la app no lo guarda. */
export function acceptanceText(a: { app: string; id: string; day: ISODate; version: number; name?: string }): string {
  const who = a.name?.trim().replace(/\s+/g, ' ')
  return `${who ? `Soy ${who} y acepto` : 'Acepto'} los términos y condiciones de ${a.app} (versión ${a.version}), el ${longDate(a.day)}.\nSoy mayor de 18 años. No tengo una lesión ni un problema de salud que me impida entrenar, o ya lo consulté con un médico. Voy a consultar a un médico y a un entrenador antes de seguir cualquier plan, y entiendo que los planes son sugerencias generales. Si algo me duele o me siento mal, voy a parar y consultar. Cuidar mi salud es mi responsabilidad, y entreno bajo mi responsabilidad.\nInstalación ${prettyId(a.id)}.`
}
/** Fecha dd/mm/aaaa dentro de un texto. */
export function findDate(text: string): ISODate | null {
  const m = text.match(/(\d{2})\/(\d{2})\/(\d{4})/)
  if (!m) return null
  const iso = `${m[3]}-${m[2]}-${m[1]}`
  return toISODate(parseISODate(iso)) === iso ? iso : null
}
export const longDate = (d: ISODate): string => d.split('-').reverse().join('/')

/** Mismo día del mes siguiente; si no existe, el último (31/01 + 1 = 28/02). */
export function addMonths(d: ISODate, n: number): ISODate {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number]
  const last = new Date(y, m - 1 + n + 1, 0).getDate()
  return toISODate(new Date(y, m - 1 + n, Math.min(day, last)))
}
/** Hasta cuándo va un pago: desde hoy o, si todavía le quedan días, desde que se le terminan (como mucho lo que dura la prueba, salvo lo que ya pagó). */
export function paidUntil(today: ISODate, months: number, opts: { endsOn?: ISODate | null; issued?: ISODate | null } = {}): ISODate {
  const limit = addDays(today, TRIAL_DAYS)
  const said = opts.endsOn && opts.endsOn > today ? (opts.endsOn < limit ? opts.endsOn : limit) : today
  return addMonths(opts.issued && opts.issued > said ? opts.issued : said, months)
}

const ALG = { name: 'ECDSA', namedCurve: 'P-256' }
const SIGN = { name: 'ECDSA', hash: 'SHA-256' }
const message = (id: string, until: ISODate) => new TextEncoder().encode(`gym-venta|1|${id}|${until}`)

export async function signCode(privateKey: JsonWebKey, id: string, until: ISODate): Promise<string> {
  const day = daysBetween(EPOCH, until)
  if (day < 0 || day > 0xffff) throw new Error('Fecha fuera de rango')
  const key = await crypto.subtle.importKey('jwk', privateKey, ALG, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign(SIGN, key, message(id, until)))
  return toBase32(new Uint8Array([day >> 8, day & 255, ...sig]))
}

/** Hasta qué día vale el código para este número; null si es de otro celular, está mal copiado o no lo firmó esa clave. */
export async function verifyCode(publicKey: string, id: string, code: string): Promise<ISODate | null> {
  const bytes = fromBase32(code)
  const pub = fromBase32(publicKey)
  if (!bytes || bytes.length !== 66 || pub?.length !== 65) return null
  const until = addDays(EPOCH, (bytes[0]! << 8) | bytes[1]!)
  try {
    const key = await crypto.subtle.importKey('raw', pub, ALG, false, ['verify'])
    return (await crypto.subtle.verify(SIGN, key, bytes.slice(2), message(id, until))) ? until : null
  } catch {
    return null
  }
}

export async function newKeys(): Promise<{ privateKey: JsonWebKey; publicKey: string }> {
  const k = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify'])
  return { privateKey: await crypto.subtle.exportKey('jwk', k.privateKey), publicKey: toBase32(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))) }
}

/** Lo que guarda cada instalación. `seen` = el día más nuevo en que se abrió: atrasar el reloj no devuelve días. */
export interface Access { id: string; start: ISODate; until?: ISODate; seen: ISODate; /** Eligió débito automático: solo cambia los textos. */ auto?: boolean; /** Condiciones aceptadas (C-09). */ terms?: { version: number; at: number } }
export interface AccessState { state: 'ok' | 'grace' | 'blocked'; paid: boolean; endsOn: ISODate; /** Días que quedan, contando hoy; 0 si ya venció. */ left: number }

/** `firstSession`: la sesión más vieja de los datos. Borrar la app e importar el backup no empieza otra prueba. */
export function accessState(a: Access, now: ISODate, firstSession?: ISODate | null): AccessState {
  const today = now > a.seen ? now : a.seen
  const start = firstSession && firstSession < a.start ? firstSession : a.start
  const trialEnd = addDays(start, TRIAL_DAYS - 1)
  const paid = !!a.until && a.until >= trialEnd
  const endsOn = paid ? a.until! : trialEnd
  const left = Math.max(0, daysBetween(today, endsOn) + 1)
  return { state: left > 0 ? 'ok' : daysBetween(endsOn, today) <= GRACE_DAYS ? 'grace' : 'blocked', paid, endsOn, left }
}
