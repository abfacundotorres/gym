import { z } from 'zod'
import { getSettings, stableStringify } from '../data/backup'
import { SETTINGS_KEY, type GymDB } from '../data/db'
import { createFirstMesocycle, replacePlan } from '../data/planRepo'
import { exercise, session } from '../data/schemas'
import type { ISODate } from '../engine/dates'
import { starterExercises } from '../engine/onboarding'
import { DISCLAIMER_VERSION, type Exercise, type Session } from '../engine/types'
import { api, ApiError } from './api'
import { normalizeCode } from './code'
import { getLink, patchLink, setLink, type Link } from './link'
import { coachPlan, SYNC_BATCH, type LinkResponse, type RestoreResponse, type SyncResponse } from './protocol'

/** Huella corta (FNV-1a de 32 bits + largo): solo decide si algo cambió desde el último envío. */
export function fingerprint(v: unknown): string {
  const s = stableStringify(v)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return `${(h >>> 0).toString(36)}.${s.length.toString(36)}`
}

/** Conecta este dispositivo con un código. Al alumno que estrena celular le devuelve su historial. */
export async function connect(db: GymDB, codeText: string, acceptedAt: number | null): Promise<Link> {
  const r = await api<LinkResponse>('link', { method: 'POST', body: { code: normalizeCode(codeText) } })
  const link: Link = { ...r, applied: 0, known: 0, sent: {}, lastSync: null, ...(r.role === 'athlete' ? { needsRestore: true } : {}) }
  setLink(link)
  if (r.role === 'athlete') {
    const settings = await getSettings(db)
    if (acceptedAt != null && !settings.disclaimer) await db.settings.put({ key: SETTINGS_KEY, value: { ...settings, disclaimer: { version: DISCLAIMER_VERSION, at: acceptedAt } } })
    // El código ya se gastó: si acá se corta internet, la conexión queda y el próximo intento termina el trabajo.
    await sync(db)
  }
  return getLink() ?? link
}

/** Solo con la app sin sesiones: trae lo que el alumno ya había compartido. Nunca pisa datos locales. */
async function restore(db: GymDB, token: string): Promise<void> {
  if ((await db.sessions.count()) > 0) return
  const raw = await api<RestoreResponse>('restore', { token })
  const data = z.object({ exercises: z.array(exercise), sessions: z.array(session) }).parse(raw)
  if (!data.sessions.length) return
  await db.transaction('rw', db.exercises, db.sessions, async () => {
    if ((await db.sessions.count()) > 0) return
    await addMissing(db, data.exercises as Exercise[])
    // El bloque de esas sesiones no viaja: quedan como historial, sin bloque.
    await db.sessions.bulkPut((data.sessions as Session[]).map((s) => ({ ...s, mesocycleId: null })))
  })
}

async function addMissing(db: GymDB, list: Exercise[]): Promise<void> {
  const have = new Set(await db.exercises.toCollection().primaryKeys())
  await db.exercises.bulkAdd(list.filter((e) => !have.has(e.id)))
}

export type SyncResult = 'ok' | 'offline' | 'revoked' | 'none' | 'error'
let running: Promise<SyncResult> | null = null
let again = false

/** Manda lo nuevo y trae el plan si cambió. De a uno por vez: si lo piden mientras corre, repite al terminar. */
export function sync(db: GymDB): Promise<SyncResult> {
  if (running) { again = true; return running }
  running = (async () => {
    let r: SyncResult
    do { again = false; r = await syncOnce(db) } while (again && r === 'ok')
    return r
  })().finally(() => { running = null })
  return running
}

async function syncOnce(db: GymDB): Promise<SyncResult> {
  const start = getLink()
  if (start?.role !== 'athlete') return 'none'
  const { token } = start
  try {
    if (start.needsRestore) {
      await restore(db, token)
      patchLink(token, ({ needsRestore: _done, ...l }) => l)
    }
    const all = (await db.sessions.where('status').equals('finished').toArray()).map((s) => ({ s, print: fingerprint(s) }))
    const pending = all.filter((x) => start.sent[x.s.id] !== x.print)
    const exercises = await db.exercises.toArray()
    const exPrint = fingerprint(exercises)
    for (let i = 0; i === 0 || i < pending.length; i += SYNC_BATCH) {
      const cur = getLink()
      if (cur?.token !== token) return 'none'
      const batch = pending.slice(i, i + SYNC_BATCH)
      const sendEx = i === 0 && exercises.length > 0 && cur.sentExercises !== exPrint
      const r = await api<SyncResponse>('sync', { method: 'POST', token, body: { applied: cur.applied, known: cur.known, sessions: batch.map((x) => x.s), ...(sendEx ? { exercises } : {}) } })
      const plan = r.plan ? coachPlan.safeParse(r.plan.body) : null
      patchLink(token, (l) => ({
        ...l,
        trainerName: r.trainerName,
        sent: { ...l.sent, ...Object.fromEntries(batch.map((x) => [x.s.id, x.print])) },
        ...(sendEx ? { sentExercises: exPrint } : {}),
        ...(r.plan && plan?.success ? { known: r.plan.version, pending: { version: r.plan.version, body: plan.data } } : {}),
        trainUntil: r.access.until,
        coachActive: r.access.active,
        lastSync: Date.now(),
      }))
    }
    return 'ok'
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      // El entrenador lo sacó o se conectó otro celular. Los datos locales no se tocan.
      if (getLink()?.token === token) setLink(null)
      return 'revoked'
    }
    return e instanceof ApiError && e.status === 0 ? 'offline' : 'error'
  }
}

/**
 * Empieza a usar el plan que mandó el entrenador. Los ejercicios que ya tenía quedan como los tenía (su historial depende de ellos) y
 * antes de reemplazar el plan se guarda una copia local (D-123). Devuelve false si hay una sesión en curso.
 */
export async function applyPendingPlan(db: GymDB, today: ISODate): Promise<boolean> {
  const link = getLink()
  if (!link?.pending) return false
  const { version, body } = link.pending
  if ((await db.sessions.where('status').equals('in_progress').count()) > 0) return false
  await addMissing(db, body.exercises as Exercise[])
  if ((await db.planDays.count()) === 0) await addMissing(db, starterExercises('gym'))
  if (!(await replacePlan(db, body.days.map(({ id: _id, ...d }) => d)))) return false
  if (!(await db.mesocycles.where('status').equals('active').first())) await createFirstMesocycle(db, today)
  patchLink(link.token, (l) => {
    const { pending, ...rest } = l
    // Si justo llegó uno más nuevo, ese sigue pendiente.
    return { ...rest, applied: version, ...(pending && pending.version > version ? { pending } : {}) }
  })
  return true
}

/** Desconecta. El servidor borra lo que el alumno había compartido; el celular no pierde nada. */
export async function disconnect(): Promise<void> {
  try {
    await api('me', { method: 'DELETE' })
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) throw e
  }
  setLink(null)
}
