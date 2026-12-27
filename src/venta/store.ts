import { useLiveQuery } from 'dexie-react-hooks'
import { useSyncExternalStore } from 'react'
import { getDB } from '../data/db'
import { toISODate, type ISODate } from '../engine/dates'
import { PUBLIC_KEY, VENTA } from './config'
import { accessState, findCode, TERMS_VERSION, verifyCode, type Access, type AccessState } from './license'

/** En localStorage y no en la base: no viaja en los backups (el número es de cada instalación). */
const KEY = 'gym.acceso'
const subs = new Set<() => void>()
let cache: { raw: string | null; value: Access | null } = { raw: null, value: null }
const today = (): ISODate => toISODate(new Date())

function read(): Access | null {
  const raw = localStorage.getItem(KEY)
  if (raw === cache.raw) return cache.value
  let value: Access | null = null
  try {
    const v = JSON.parse(raw ?? 'null') as Access | null
    if (v && [v.id, v.start, v.seen].every((x) => typeof x === 'string')) value = v
  } catch { /* se arma de nuevo */ }
  cache = { raw, value }
  return value
}
function write(a: Access) {
  localStorage.setItem(KEY, JSON.stringify(a))
  subs.forEach((f) => f())
}

/** Al abrir la app: anota el día. La prueba empieza al aceptar las condiciones. */
export function startAccess(): void {
  if (!VENTA) return
  const a = read(), now = today()
  if (a && now > a.seen) write({ ...a, seen: now })
}

/** "Sí, acepto" (C-09): la primera vez crea el número de la instalación y arranca la prueba. `id`: el que ya se puso en el mensaje. */
export function acceptTerms(id: string): void {
  const now = today()
  write({ ...(read() ?? { id, start: now, seen: now }), terms: { version: TERMS_VERSION, at: Date.now() } })
}

/** Acepta el código si es para este celular. Devuelve hasta cuándo vale, o por qué no. */
export async function activate(text: string, auto: boolean): Promise<{ until: ISODate } | { error: 'format' | 'invalid' | 'expired' }> {
  const a = read(), code = findCode(text)
  if (!a || !code) return { error: 'format' }
  const until = await verifyCode(PUBLIC_KEY, a.id, code)
  if (!until) return { error: 'invalid' }
  if (until < today()) return { error: 'expired' }
  // Un código más viejo que el que ya está no acorta nada. `seen` vuelve a hoy por si el reloj estuvo adelantado.
  const best = a.until && a.until > until ? a.until : until
  write({ ...a, until: best, seen: today(), auto })
  return { until: best }
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** Lo que haya guardado de la aceptación, para reenviarla. */
export function useAcceptance(): { id: string; version: number; at: number } | null {
  const a = useSyncExternalStore(subscribe, read)
  return a?.terms ? { id: a.id, ...a.terms } : null
}
/** Cuándo aceptó las condiciones vigentes; null si falta. */
export function useTermsAcceptedAt(): number | null {
  const t = useSyncExternalStore(subscribe, read)?.terms
  return t && t.version >= TERMS_VERSION ? t.at : null
}
export function useAccess(): (AccessState & { id: string; auto: boolean }) | null {
  const a = useSyncExternalStore(subscribe, read)
  const first = useLiveQuery(async () => (VENTA ? ((await getDB().sessions.orderBy('date').filter((s) => s.source === 'app').first())?.date ?? null) : null))
  return VENTA && a ? { ...accessState(a, today(), first), id: a.id, auto: !!a.auto } : null
}
