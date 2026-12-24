import type { D1Database, Fetcher } from '@cloudflare/workers-types'
import type { ZodType } from 'zod'
import { CODE_ALPHABET, CODE_LENGTH, normalizeCode, validCode } from '../../src/coach/code'
import { accountState, cutoff, lease, type Account } from '../../src/coach/access'
import {
  athleteRequest, coachPlan, linkRequest, MAX_BODY, syncRequest, trainerPatch, trainerRequest,
  type AthleteDetail, type AthleteRow, type AthletesResponse, type CodeResponse, type LinkResponse, type RestoreResponse, type SyncResponse,
} from '../../src/coach/protocol'

/**
 * API de entrenadores y alumnos (C-01). Sin contraseñas ni mails: cada dispositivo canjea un código de un solo uso por un token.
 * Reglas de acceso: un entrenador solo ve a sus alumnos; un alumno solo lo suyo; la administración usa un secreto aparte.
 */
export interface Env { DB: D1Database; ASSETS?: Fetcher; ADMIN_SECRET?: string }

const DAY = 86_400_000
export const CODE_DAYS = 7
/** Un entrenador puede usar celular y computadora; un alumno, un solo celular: conectar otro desconecta el anterior. */
export const MAX_DEVICES = { trainer: 2, athlete: 1 } as const
const HISTORY = 300

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

interface AccountRow { active: number; paid_until: number | null }
const account = (r: AccountRow): Account => ({ active: !!r.active, paidUntil: r.paid_until })

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function randomToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function randomCode(role: 'trainer' | 'athlete'): string {
  let out = role === 'trainer' ? 'E' : 'A'
  while (out.length < CODE_LENGTH) {
    // Se descartan los bytes que no entran justo en el alfabeto, para que todas las letras tengan la misma probabilidad.
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (out.length < CODE_LENGTH && b < 256 - (256 % CODE_ALPHABET.length)) out += CODE_ALPHABET[b % CODE_ALPHABET.length]
    }
  }
  return out
}

async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'Demasiados datos en un pedido.')
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new HttpError(400, 'Pedido inválido.') }
  const r = schema.safeParse(raw)
  if (!r.success) throw new HttpError(400, `Datos inválidos: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`)
  return r.data
}

/** Un código nuevo anula los anteriores de la misma persona. */
async function issueCode(env: Env, role: 'trainer' | 'athlete', id: string, now: number): Promise<CodeResponse> {
  const code = randomCode(role)
  const expiresAt = now + CODE_DAYS * DAY
  await env.DB.batch([
    env.DB.prepare('DELETE FROM codes WHERE subject_id = ? OR expires_at < ?').bind(id, now),
    env.DB.prepare('INSERT INTO codes (hash, role, subject_id, expires_at) VALUES (?, ?, ?, ?)').bind(await sha256(code), role, id, expiresAt),
  ])
  return { id, code, expiresAt }
}

async function link(env: Env, req: Request, now: number): Promise<LinkResponse> {
  const code = normalizeCode((await body(req, linkRequest)).code)
  const bad = new HttpError(404, 'El código no existe, ya se usó o venció. Pedí uno nuevo.')
  if (!validCode(code)) throw bad
  // Borrar y leer en la misma instrucción: dos pedidos a la vez no pueden canjear el mismo código.
  const row = await env.DB.prepare('DELETE FROM codes WHERE hash = ? AND expires_at >= ? RETURNING role, subject_id').bind(await sha256(code), now).first<{ role: 'trainer' | 'athlete'; subject_id: string }>()
  if (!row) throw bad
  const who = row.role === 'trainer'
    ? await env.DB.prepare('SELECT name, name AS trainer FROM trainers WHERE id = ?').bind(row.subject_id).first<{ name: string; trainer: string }>()
    : await env.DB.prepare('SELECT a.name, t.name AS trainer FROM athletes a JOIN trainers t ON t.id = a.trainer_id WHERE a.id = ?').bind(row.subject_id).first<{ name: string; trainer: string }>()
  if (!who) throw bad
  const token = randomToken()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM tokens WHERE subject_id = ?1 AND hash NOT IN (SELECT hash FROM tokens WHERE subject_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT ?2)').bind(row.subject_id, MAX_DEVICES[row.role] - 1),
    env.DB.prepare('INSERT INTO tokens (hash, role, subject_id, created_at) VALUES (?, ?, ?, ?)').bind(await sha256(token), row.role, row.subject_id, now),
  ])
  return { token, role: row.role, name: who.name, trainerName: who.trainer }
}

async function auth(env: Env, req: Request): Promise<{ role: 'trainer' | 'athlete'; id: string; hash: string }> {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? '')?.[1]
  if (!token) throw new HttpError(401, 'Falta conectarse.')
  const hash = await sha256(token)
  const row = await env.DB.prepare('SELECT role, subject_id FROM tokens WHERE hash = ?').bind(hash).first<{ role: 'trainer' | 'athlete'; subject_id: string }>()
  if (!row) throw new HttpError(401, 'Este dispositivo ya no está conectado.')
  return { role: row.role, id: row.subject_id, hash }
}

// ---------- Entrenador ----------

const ROW = `SELECT a.id, a.name, a.last_seen AS lastSeen, a.plan_version AS planVersion, a.plan_applied AS planApplied,
  EXISTS (SELECT 1 FROM tokens k WHERE k.subject_id = a.id) AS connected,
  (SELECT MAX(date) FROM sessions s WHERE s.athlete_id = a.id) AS lastDate,
  (SELECT COUNT(*) FROM sessions s WHERE s.athlete_id = a.id AND s.date > ?1) AS week,
  EXISTS (SELECT 1 FROM sessions s WHERE s.athlete_id = a.id AND s.date > ?1 AND s.pain = 1) AS pain
  FROM athletes a WHERE a.trainer_id = ?2`
type RawRow = Omit<AthleteRow, 'connected' | 'pain'> & { connected: number; pain: number }
const toRow = (r: RawRow): AthleteRow => ({ ...r, connected: !!r.connected, pain: !!r.pain })
const weekAgo = (now: number) => new Date(now - 7 * DAY).toISOString().slice(0, 10)

async function trainerApi(env: Env, req: Request, path: string[], trainerId: string, now: number): Promise<unknown> {
  const t = await env.DB.prepare('SELECT name, max_athletes, active, paid_until FROM trainers WHERE id = ?').bind(trainerId).first<{ name: string; max_athletes: number } & AccountRow>()
  if (!t) throw new HttpError(401, 'Este dispositivo ya no está conectado.')
  const state = accountState(account(t), now)
  if (state === 'blocked') throw new HttpError(402, 'Tu cuenta no está activa, y tus alumnos no pueden empezar sesiones. Tus planes y sus datos siguen guardados: regularizala para volver.')
  const [, id, sub] = path
  const m = req.method

  if (!id) {
    if (m === 'GET') {
      const { results } = await env.DB.prepare(`${ROW} ORDER BY a.name COLLATE NOCASE`).bind(weekAgo(now), trainerId).all<RawRow>()
      return { name: t.name, overdue: state === 'grace' ? { since: t.paid_until!, cutoff: cutoff(account(t))! } : null, maxAthletes: t.max_athletes, athletes: results.map(toRow) } satisfies AthletesResponse
    }
    if (m === 'POST') {
      const { name } = await body(req, athleteRequest)
      const newId = crypto.randomUUID()
      // El tope se controla en la misma instrucción que inserta.
      const r = await env.DB.prepare('INSERT INTO athletes (id, trainer_id, name, created_at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM athletes WHERE trainer_id = ?2) < ?5').bind(newId, trainerId, name, now, t.max_athletes).run()
      if (!r.meta.changes) throw new HttpError(409, `Llegaste al máximo de ${t.max_athletes} alumnos.`)
      return issueCode(env, 'athlete', newId, now)
    }
    throw new HttpError(405, 'No se puede.')
  }

  // De acá en adelante, todo pide que el alumno sea de este entrenador.
  const a = await env.DB.prepare('SELECT plan, exercises FROM athletes WHERE id = ? AND trainer_id = ?').bind(id, trainerId).first<{ plan: string | null; exercises: string | null }>()
  if (!a) throw new HttpError(404, 'No encontré a ese alumno.')

  if (!sub && m === 'GET') {
    const [row, sessions] = await Promise.all([
      env.DB.prepare(`${ROW} AND a.id = ?3`).bind(weekAgo(now), trainerId, id).first<RawRow>(),
      env.DB.prepare('SELECT data FROM sessions WHERE athlete_id = ? ORDER BY date DESC LIMIT ?').bind(id, HISTORY).all<{ data: string }>(),
    ])
    if (!row) throw new HttpError(404, 'No encontré a ese alumno.')
    return { athlete: toRow(row), plan: a.plan ? JSON.parse(a.plan) : null, exercises: a.exercises ? JSON.parse(a.exercises) : [], sessions: sessions.results.map((s) => JSON.parse(s.data)) } satisfies AthleteDetail
  }
  if (!sub && m === 'DELETE') {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM tokens WHERE subject_id = ?').bind(id),
      env.DB.prepare('DELETE FROM codes WHERE subject_id = ?').bind(id),
      env.DB.prepare('DELETE FROM sessions WHERE athlete_id = ?').bind(id),
      env.DB.prepare('DELETE FROM athletes WHERE id = ?').bind(id),
    ])
    return { ok: true }
  }
  if (sub === 'code' && m === 'POST') return issueCode(env, 'athlete', id, now)
  if (sub === 'plan' && m === 'PUT') {
    const plan = await body(req, coachPlan)
    const r = await env.DB.prepare('UPDATE athletes SET plan = ?, plan_version = plan_version + 1, plan_at = ? WHERE id = ? RETURNING plan_version AS version').bind(JSON.stringify(plan), now, id).first<{ version: number }>()
    return { version: r?.version ?? 0 }
  }
  throw new HttpError(404, 'No existe.')
}

// ---------- Alumno ----------

async function athleteApi(env: Env, req: Request, path: string[], id: string, now: number): Promise<unknown> {
  const a = await env.DB.prepare('SELECT a.plan, a.plan_version, a.exercises, t.name AS trainer, t.active, t.paid_until FROM athletes a JOIN trainers t ON t.id = a.trainer_id WHERE a.id = ?').bind(id).first<{ plan: string | null; plan_version: number; exercises: string | null; trainer: string } & AccountRow>()
  if (!a) throw new HttpError(401, 'Este dispositivo ya no está conectado.')

  if (path[0] === 'sync' && req.method === 'POST') {
    const r = await body(req, syncRequest)
    await env.DB.batch([
      env.DB.prepare('UPDATE athletes SET last_seen = ?, plan_applied = ?, exercises = COALESCE(?, exercises) WHERE id = ?').bind(now, Math.min(r.applied, a.plan_version), r.exercises ? JSON.stringify(r.exercises) : null, id),
      ...r.sessions.map((s) => env.DB.prepare('INSERT INTO sessions (athlete_id, id, date, pain, data) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (athlete_id, id) DO UPDATE SET date = ?3, pain = ?4, data = ?5')
        .bind(id, s.id, s.date, s.items.some((i) => i.pain) ? 1 : 0, JSON.stringify(s))),
    ])
    // Con la cuenta cortada se siguen recibiendo sesiones (son del alumno), pero no se entregan planes.
    const access = lease(account(a), now)
    return { trainerName: a.trainer, access, ...(access.active && a.plan && a.plan_version > r.known ? { plan: { version: a.plan_version, body: JSON.parse(a.plan) } } : {}) } satisfies SyncResponse
  }
  if (path[0] === 'restore' && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT data FROM sessions WHERE athlete_id = ? ORDER BY date').bind(id).all<{ data: string }>()
    return { exercises: a.exercises ? JSON.parse(a.exercises) : [], sessions: results.map((s) => JSON.parse(s.data)) } satisfies RestoreResponse
  }
  throw new HttpError(404, 'No existe.')
}

/** Desconectarse. Al alumno además se le borra del servidor todo lo que había compartido. */
async function leave(env: Env, who: { role: 'trainer' | 'athlete'; id: string; hash: string }): Promise<unknown> {
  if (who.role === 'trainer') await env.DB.prepare('DELETE FROM tokens WHERE hash = ?').bind(who.hash).run()
  else {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM tokens WHERE subject_id = ?').bind(who.id),
      env.DB.prepare('DELETE FROM sessions WHERE athlete_id = ?').bind(who.id),
      env.DB.prepare('UPDATE athletes SET exercises = NULL, last_seen = NULL, plan_applied = 0 WHERE id = ?').bind(who.id),
    ])
  }
  return { ok: true }
}

// ---------- Administración (Facu) ----------

async function adminApi(env: Env, req: Request, path: string[], now: number): Promise<unknown> {
  const given = req.headers.get('x-admin-secret') ?? ''
  // Sin secreto configurado no hay administración. Se comparan los hashes: el tiempo no dice nada del secreto.
  if (!env.ADMIN_SECRET || env.ADMIN_SECRET.length < 16 || (await sha256(given)) !== (await sha256(env.ADMIN_SECRET))) throw new HttpError(403, 'No autorizado.')
  const [, kind, id, sub] = path
  if (kind !== 'trainers') throw new HttpError(404, 'No existe.')
  if (!id && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT t.id, t.name, t.active, t.max_athletes AS maxAthletes, t.paid_until AS paidUntil, (SELECT COUNT(*) FROM athletes a WHERE a.trainer_id = t.id) AS athletes FROM trainers t ORDER BY t.name').all()
    return results
  }
  if (!id && req.method === 'POST') {
    const { name, maxAthletes, paidUntil } = await body(req, trainerRequest)
    const newId = crypto.randomUUID()
    await env.DB.prepare('INSERT INTO trainers (id, name, max_athletes, created_at, paid_until) VALUES (?, ?, ?, ?, ?)').bind(newId, name, maxAthletes, now, paidUntil ?? null).run()
    return issueCode(env, 'trainer', newId, now)
  }
  if (!id || !(await env.DB.prepare('SELECT 1 FROM trainers WHERE id = ?').bind(id).first())) throw new HttpError(404, 'No existe.')
  if (sub === 'code' && req.method === 'POST') return issueCode(env, 'trainer', id, now)
  if (!sub && req.method === 'PATCH') {
    const p = await body(req, trainerPatch)
    await env.DB.prepare('UPDATE trainers SET active = COALESCE(?, active), max_athletes = COALESCE(?, max_athletes), paid_until = CASE WHEN ? THEN ? ELSE paid_until END WHERE id = ?')
      .bind(p.active == null ? null : Number(p.active), p.maxAthletes ?? null, p.paidUntil === undefined ? 0 : 1, p.paidUntil ?? null, id).run()
    return { ok: true }
  }
  throw new HttpError(404, 'No existe.')
}

export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)
  try {
    if (path[0] === 'admin') return json(await adminApi(env, req, path, now))
    if (path[0] === 'link' && req.method === 'POST') return json(await link(env, req, now))
    const who = await auth(env, req)
    if (path[0] === 'me' && req.method === 'DELETE') return json(await leave(env, who))
    if (path[0] === 'athletes') {
      if (who.role !== 'trainer') throw new HttpError(403, 'Solo para entrenadores.')
      return json(await trainerApi(env, req, path, who.id, now))
    }
    if (who.role !== 'athlete') throw new HttpError(403, 'Solo para alumnos.')
    return json(await athleteApi(env, req, path, who.id, now))
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    // Solo el tipo de error: los mensajes de la base pueden traer datos de una persona.
    console.error('api', e instanceof Error ? e.name : 'error')
    return json({ error: 'Falló el servidor. Probá de nuevo en un rato.' }, 500)
  }
}
