import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import type { AthleteDetail, AthletesResponse, CodeResponse, LinkResponse, SyncResponse } from '../../src/coach/protocol'
import { planPayload } from '../../src/coach/plan'
import { starterExercises, starterPlan } from '../../src/engine/onboarding'
import type { Session } from '../../src/engine/types'
import { CODE_DAYS, handle, type Env } from './api'

const SECRET = 'secreto-de-prueba-largo'
const NOW = Date.parse('2026-11-12T12:00:00Z')
let env: Env
let close: () => Promise<void>

beforeAll(async () => {
  const p = await getPlatformProxy<Env>({ configPath: 'server/wrangler.jsonc', persist: false })
  env = { DB: p.env.DB, ADMIN_SECRET: SECRET }
  close = p.dispose
  const sql = readdirSync('server/migrations').sort().map((f) => readFileSync(`server/migrations/${f}`, 'utf8')).join('\n').replace(/--.*$/gm, '')
  for (const s of sql.split(';').map((x) => x.trim()).filter(Boolean)) await env.DB.prepare(s).run()
}, 30_000)
afterAll(() => close())

async function call<T = Record<string, unknown>>(method: string, path: string, o: { token?: string; body?: unknown; admin?: string; now?: number } = {}): Promise<{ status: number; data: T }> {
  const res = await handle(new Request(`https://x.test/api/${path}`, {
    method,
    headers: { ...(o.token ? { authorization: `Bearer ${o.token}` } : {}), ...(o.admin ? { 'x-admin-secret': o.admin } : {}) },
    ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}),
  }), env, o.now ?? NOW)
  return { status: res.status, data: (await res.json()) as T }
}
const redeem = (code: string, now = NOW) => call<LinkResponse>('POST', 'link', { body: { code }, now })

async function trainer(name = 'Caro', maxAthletes = 30) {
  const c = await call<CodeResponse>('POST', 'admin/trainers', { admin: SECRET, body: { name, maxAthletes } })
  return { id: c.data.id, token: (await redeem(c.data.code)).data.token }
}
async function athlete(t: { token: string }, name = 'Leo') {
  const c = await call<CodeResponse>('POST', 'athletes', { token: t.token, body: { name } })
  return { id: c.data.id, token: (await redeem(c.data.code)).data.token }
}
const session = (id: string, date: string, over: Partial<Session> = {}): Session => ({
  id, date, planDayId: 'plan-1', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: 'pec_deck', sets: [{ id: 's', type: 'W', weight: 40, reps: 12 }] }], exerciseIds: ['pec_deck'], ...over,
})
const exs = starterExercises('gym')
const plan = planPayload(starterPlan({ gear: 'gym', level: 'new', weekdays: [1, 4], priority: [] }), exs)
const syncBody = (sessions: Session[] = [], o: object = {}) => ({ applied: 0, known: 0, sessions, ...o })

describe('códigos', () => {
  it('se usan una sola vez, aun con dos pedidos a la vez, y aceptan minúsculas, guiones o el link', async () => {
    const t = await trainer()
    const c = (await call<CodeResponse>('POST', 'athletes', { token: t.token, body: { name: 'Ana' } })).data.code
    const pasted = `https://app.test/#/unirme/${c.slice(0, 3)}-${c.slice(3).toLowerCase()}`
    const r = await Promise.all([redeem(pasted), redeem(c)])
    expect(r.map((x) => x.status).sort()).toEqual([200, 404])
    expect(r.find((x) => x.status === 200)!.data).toMatchObject({ role: 'athlete', name: 'Ana', trainerName: 'Caro' })
  })
  it('vencen, y pedir uno nuevo anula el anterior', async () => {
    const t = await trainer()
    const a = (await call<CodeResponse>('POST', 'athletes', { token: t.token, body: { name: 'Ana' } })).data
    expect((await redeem(a.code, NOW + CODE_DAYS * 86_400_000 + 1)).status).toBe(404)
    const b = (await call<CodeResponse>('POST', `athletes/${a.id}/code`, { token: t.token })).data
    expect((await redeem(a.code)).status).toBe(404)
    expect((await redeem(b.code)).status).toBe(200)
  })
  it('un alumno usa un celular: conectar otro desconecta el primero. Un entrenador, dos', async () => {
    const t = await trainer()
    const a = await athlete(t)
    const again = (await call<CodeResponse>('POST', `athletes/${a.id}/code`, { token: t.token })).data.code
    const second = (await redeem(again)).data.token
    expect((await call('POST', 'sync', { token: a.token, body: syncBody() })).status).toBe(401)
    expect((await call('POST', 'sync', { token: second, body: syncBody() })).status).toBe(200)
    const tokens = [t.token]
    for (let i = 1; i <= 2; i++) tokens.push((await redeem((await call<CodeResponse>('POST', `admin/trainers/${t.id}/code`, { admin: SECRET })).data.code, NOW + i)).data.token)
    expect(await Promise.all(tokens.map(async (token) => (await call('GET', 'athletes', { token })).status))).toEqual([401, 200, 200])
  })
  it('en la base no queda ningún token ni código en claro', async () => {
    const t = await trainer()
    const c = (await call<CodeResponse>('POST', 'athletes', { token: t.token, body: { name: 'Ana' } })).data.code
    const dump = JSON.stringify([(await env.DB.prepare('SELECT * FROM tokens').all()).results, (await env.DB.prepare('SELECT * FROM codes').all()).results])
    expect(dump).not.toContain(t.token)
    expect(dump).not.toContain(c)
  })
})

describe('acceso', () => {
  it('un entrenador no puede ver, tocar ni borrar alumnos de otro', async () => {
    const t1 = await trainer('Uno'), t2 = await trainer('Dos')
    const a = await athlete(t1, 'Privado')
    for (const [m, p, body] of [['GET', `athletes/${a.id}`], ['PUT', `athletes/${a.id}/plan`, plan], ['POST', `athletes/${a.id}/code`], ['DELETE', `athletes/${a.id}`]] as const) {
      expect((await call(m, p, { token: t2.token, body })).status, `${m} ${p}`).toBe(404)
    }
    expect((await call<AthletesResponse>('GET', 'athletes', { token: t2.token })).data.athletes).toEqual([])
    expect((await call<AthletesResponse>('GET', 'athletes', { token: t1.token })).data.athletes.map((x) => x.name)).toEqual(['Privado'])
  })
  it('cada rol solo usa lo suyo, y sin token o secreto no se entra', async () => {
    const t = await trainer()
    const a = await athlete(t)
    expect((await call('GET', 'athletes', { token: a.token })).status).toBe(403)
    expect((await call('GET', 'restore', { token: t.token })).status).toBe(403)
    expect((await call('GET', 'athletes')).status).toBe(401)
    expect((await call('GET', 'athletes', { token: 'f'.repeat(64) })).status).toBe(401)
    expect((await call('GET', 'admin/trainers')).status).toBe(403)
    expect((await call('GET', 'admin/trainers', { admin: 'otro', token: t.token })).status).toBe(403)
    const sin = await handle(new Request('https://x.test/api/admin/trainers', { headers: { 'x-admin-secret': '' } }), { DB: env.DB })
    expect(sin.status).toBe(403)
  })
  it('respeta el tope de alumnos y la pausa del entrenador', async () => {
    const t = await trainer('Chico', 1)
    const a = await athlete(t)
    expect((await call('POST', 'athletes', { token: t.token, body: { name: 'Otro' } })).status).toBe(409)
    await call('PATCH', `admin/trainers/${t.id}`, { admin: SECRET, body: { active: false } })
    expect((await call('GET', 'athletes', { token: t.token })).status).toBe(402)
    expect((await call('POST', 'sync', { token: a.token, body: syncBody() })).status).toBe(200)
    await call('PATCH', `admin/trainers/${t.id}`, { admin: SECRET, body: { active: true, maxAthletes: 2 } })
    expect((await call('POST', 'athletes', { token: t.token, body: { name: 'Otro' } })).status).toBe(200)
  })
})

describe('falta de pago (C-03)', () => {
  const DAY = 86_400_000
  const pay = (id: string, paidUntil: number | null) => call('PATCH', `admin/trainers/${id}`, { admin: SECRET, body: { paidUntil } })
  const access = async (token: string, now: number) => (await call<SyncResponse>('POST', 'sync', { token, body: syncBody(), now })).data
  it('al día, en gracia y cortado: el alumno se frena recién al final de la gracia, y pagar lo reactiva', async () => {
    const t = await trainer(), a = await athlete(t)
    await call('PUT', `athletes/${a.id}/plan`, { token: t.token, body: plan })
    const list = async (now: number) => call<AthletesResponse>('GET', 'athletes', { token: t.token, now })
    expect((await access(a.token, NOW)).access).toEqual({ active: true, until: NOW + 14 * DAY })
    await pay(t.id, NOW)
    // Paga hasta hoy: el permiso del celular no pasa del corte, aunque después no se conecte más.
    expect((await access(a.token, NOW)).access).toEqual({ active: true, until: NOW + 7 * DAY })
    expect((await list(NOW)).data.overdue).toBeNull()
    expect((await list(NOW + DAY)).data.overdue).toEqual({ since: NOW, cutoff: NOW + 7 * DAY })
    const after = NOW + 7 * DAY + 1
    expect((await list(after)).status).toBe(402)
    const cut = await access(a.token, after)
    expect(cut.access).toEqual({ active: false, until: 0 })
    expect(cut.plan).toBeUndefined()
    await pay(t.id, after + 30 * DAY)
    expect(await access(a.token, after)).toMatchObject({ access: { active: true }, plan: { version: 1 } })
    expect((await list(after)).status).toBe(200)
  })
  it('la pausa a mano corta sin gracia, y cambiar otra cosa no toca el vencimiento', async () => {
    const t = await trainer(), a = await athlete(t)
    await pay(t.id, NOW + DAY)
    await call('PATCH', `admin/trainers/${t.id}`, { admin: SECRET, body: { active: false, maxAthletes: 5 } })
    expect((await access(a.token, NOW)).access.active).toBe(false)
    await call('PATCH', `admin/trainers/${t.id}`, { admin: SECRET, body: { active: true } })
    expect((await access(a.token, NOW)).access.until).toBe(NOW + 8 * DAY)
    await pay(t.id, null)
    expect((await access(a.token, NOW + 900 * DAY)).access.active).toBe(true)
  })
  it('con la cuenta cortada, las sesiones del alumno se siguen guardando', async () => {
    const t = await trainer(), a = await athlete(t)
    await pay(t.id, NOW - 30 * DAY)
    await call('POST', 'sync', { token: a.token, body: syncBody([session('s', '2026-11-10')]) })
    await pay(t.id, null)
    expect((await call<AthleteDetail>('GET', `athletes/${a.id}`, { token: t.token })).data.sessions).toHaveLength(1)
  })
})

describe('plan y sesiones', () => {
  it('el plan llega una vez por versión y el entrenador ve cuál se está usando', async () => {
    const t = await trainer()
    const a = await athlete(t)
    expect((await call('PUT', `athletes/${a.id}/plan`, { token: t.token, body: plan })).data).toEqual({ version: 1 })
    const first = await call<SyncResponse>('POST', 'sync', { token: a.token, body: syncBody() })
    expect(first.data.plan).toEqual({ version: 1, body: plan })
    expect((await call<SyncResponse>('POST', 'sync', { token: a.token, body: syncBody([], { known: 1, applied: 1 }) })).data.plan).toBeUndefined()
    await call('PUT', `athletes/${a.id}/plan`, { token: t.token, body: plan })
    const d = (await call<AthleteDetail>('GET', `athletes/${a.id}`, { token: t.token })).data
    expect(d.athlete).toMatchObject({ planVersion: 2, planApplied: 1 })
    expect((await call<SyncResponse>('POST', 'sync', { token: a.token, body: syncBody([], { known: 1, applied: 1 }) })).data.plan?.version).toBe(2)
  })
  it('rechaza planes rotos: ejercicio sin definir, día vacío o dos días iguales', async () => {
    const t = await trainer()
    const a = await athlete(t)
    const put = async (body: unknown) => (await call('PUT', `athletes/${a.id}/plan`, { token: t.token, body })).status
    expect(await put({ ...plan, exercises: plan.exercises.slice(1) })).toBe(400)
    expect(await put({ ...plan, days: [{ ...plan.days[0]!, items: [] }] })).toBe(400)
    expect(await put({ ...plan, days: [plan.days[0], plan.days[0]] })).toBe(400)
    expect(await put({ ...plan, days: [] })).toBe(400)
  })
  it('una sesión corregida reemplaza a la anterior; el resumen cuenta 7 días', async () => {
    const t = await trainer()
    const a = await athlete(t)
    await call('POST', 'sync', { token: a.token, body: syncBody([session('viejo', '2026-10-01', { items: [] }), session('s1', '2026-11-10')], { exercises: exs }) })
    const row = async () => (await call<AthletesResponse>('GET', 'athletes', { token: t.token })).data.athletes[0]!
    expect(await row()).toMatchObject({ connected: true, lastDate: '2026-11-10', week: 1, lastSeen: NOW })
    await call('POST', 'sync', { token: a.token, body: syncBody([session('s1', '2026-11-11')]) })
    expect(await row()).toMatchObject({ lastDate: '2026-11-11', week: 1 })
    const d = (await call<AthleteDetail>('GET', `athletes/${a.id}`, { token: t.token })).data
    expect(d.sessions.map((s) => [s.id, s.date])).toEqual([['s1', '2026-11-11'], ['viejo', '2026-10-01']])
    expect(d.exercises).toHaveLength(exs.length) // la segunda vez no los mandó: no se borran
  })
  it('no acepta sesiones sin terminar ni pedidos enormes', async () => {
    const t = await trainer()
    const a = await athlete(t)
    expect((await call('POST', 'sync', { token: a.token, body: syncBody([session('x', '2026-11-10', { status: 'in_progress' })]) })).status).toBe(400)
    expect((await call('POST', 'sync', { token: a.token, body: { basura: 'x'.repeat(1_000_001) } })).status).toBe(413)
  })
  it('el mismo id de sesión en dos alumnos no se mezcla', async () => {
    const t = await trainer()
    const a = await athlete(t, 'A'), b = await athlete(t, 'B')
    await call('POST', 'sync', { token: a.token, body: syncBody([session('igual', '2026-11-10', { planDayId: 'de A' })]) })
    await call('POST', 'sync', { token: b.token, body: syncBody([session('igual', '2026-11-11', { planDayId: 'de B' })]) })
    expect((await call<AthleteDetail>('GET', `athletes/${a.id}`, { token: t.token })).data.sessions.map((s) => s.planDayId)).toEqual(['de A'])
  })
})

describe('datos de salud (C-04)', () => {
  it('aunque un celular los mande, el servidor no los guarda en ninguna tabla', async () => {
    const t = await trainer()
    const a = await athlete(t)
    const s = session('salud', '2026-11-10', {
      note: 'SECRETO-1', readiness: { sleep: 1, energy: 1 }, factors: ['alcohol'], soreness: { chest: 3 }, offDay: true, feedback: { chest: { pump: 1 } }, setsDelta: { pec_deck: -1 },
      items: [{ exerciseId: 'pec_deck', note: 'SECRETO-2', pain: 'dolor', sore: 3, sets: [{ id: 's', type: 'W', weight: 40, reps: 12, note: 'SECRETO-3' }] }],
    })
    const ex = { ...exs[0]!, note: 'SECRETO-4', safetyNote: 'SECRETO-5', zones: ['knee'] }
    expect((await call('POST', 'sync', { token: a.token, body: syncBody([s], { exercises: [ex] }) })).status).toBe(200)
    await call('PUT', `athletes/${a.id}/plan`, { token: t.token, body: { ...plan, exercises: plan.exercises.map((e) => ({ ...e, note: 'SECRETO-6' })) } })
    const all = JSON.stringify(await Promise.all(['sessions', 'athletes'].map(async (x) => (await env.DB.prepare(`SELECT * FROM ${x}`).all()).results)))
    expect(all).toContain('salud')
    expect(all).not.toMatch(/SECRETO|readiness|factors|sore|offDay|feedback|setsDelta|pain|dolor|zones/)
  })
})

describe('irse', () => {
  it('al desconectarse, el alumno se lleva sus datos del servidor; el entrenador conserva el nombre', async () => {
    const t = await trainer()
    const a = await athlete(t)
    await call('POST', 'sync', { token: a.token, body: syncBody([session('s', '2026-11-10')], { exercises: exs }) })
    await call('DELETE', 'me', { token: a.token })
    const d = (await call<AthleteDetail>('GET', `athletes/${a.id}`, { token: t.token })).data
    expect(d).toMatchObject({ sessions: [], exercises: [], athlete: { connected: false, lastSeen: null } })
    expect((await call('POST', 'sync', { token: a.token, body: syncBody() })).status).toBe(401)
  })
  it('cuando el entrenador saca a un alumno no queda nada de él', async () => {
    const t = await trainer()
    const a = await athlete(t)
    await call('POST', 'sync', { token: a.token, body: syncBody([session('s', '2026-11-10')]) })
    expect((await call('DELETE', `athletes/${a.id}`, { token: t.token })).status).toBe(200)
    for (const [tabla, col] of [['athletes', 'id'], ['sessions', 'athlete_id'], ['tokens', 'subject_id'], ['codes', 'subject_id']]) {
      expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tabla} WHERE ${col} = ?`).bind(a.id).first<{ n: number }>())!.n, tabla).toBe(0)
    }
  })
})
