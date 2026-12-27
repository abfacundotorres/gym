import 'fake-indexeddb/auto'
import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { api, ApiError } from '../../src/coach/api'
import { trainBlock } from '../../src/coach/access'
import { getLink, setLink } from '../../src/coach/link'
import { planPayload } from '../../src/coach/plan'
import type { AthleteDetail, CodeResponse, LinkResponse } from '../../src/coach/protocol'
import { applyPendingPlan, connect, disconnect, sync } from '../../src/coach/sync'
import { applyImport, exportBackup } from '../../src/data/backup'
import { createDB, type GymDB } from '../../src/data/db'
import { starterExercises, starterPlan } from '../../src/engine/onboarding'
import type { Session } from '../../src/engine/types'
import { handle, type Env } from './api'

// La app contra el servidor de verdad (sin HTTP): lo que se prueba es que las dos puntas se entiendan.
const TODAY = '2026-11-12'
let env: Env, close: () => Promise<void>
let online = true, requests = 0
let intercept: ((path: string) => Response | null) | null = null
const store = new Map<string, string>()

beforeAll(async () => {
  const p = await getPlatformProxy<Env>({ configPath: 'server/wrangler.jsonc', persist: false })
  env = { DB: p.env.DB, ADMIN_SECRET: 'secreto-de-prueba-largo' }
  close = p.dispose
  for (const s of readdirSync('server/migrations').sort().map((f) => readFileSync(`server/migrations/${f}`, 'utf8')).join('\n').replace(/--.*$/gm, '').split(';').map((x) => x.trim()).filter(Boolean)) await env.DB.prepare(s).run()
}, 30_000)
afterAll(() => close())

let n = 0
const dbs: GymDB[] = []
const open = () => { const db = createDB(`sync-${n++}`); dbs.push(db); return db }
beforeEach(() => {
  store.clear(); online = true; requests = 0; intercept = null
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    requests++
    if (!online) throw new TypeError('Failed to fetch')
    return intercept?.(url) ?? handle(new Request(`https://x.test${url}`, init), env)
  })
})
afterEach(async () => { vi.unstubAllGlobals(); for (const db of dbs.splice(0)) await db.delete() })

async function setup() {
  const t = await (await handle(new Request('https://x.test/api/admin/trainers', { method: 'POST', headers: { 'x-admin-secret': env.ADMIN_SECRET! }, body: JSON.stringify({ name: 'Caro', maxAthletes: 30 }) }), env)).json() as CodeResponse
  const trainer = (await api<LinkResponse>('link', { method: 'POST', body: { code: t.code } })).token
  const a = await api<CodeResponse>('athletes', { method: 'POST', token: trainer, body: { name: 'Leo' } })
  const plan = (days: number[]) => planPayload(starterPlan({ gear: 'gym', level: 'new', weekdays: days, priority: [] }), starterExercises('gym'))
  return {
    trainer, code: a.code, id: a.id,
    newCode: async () => (await api<CodeResponse>(`athletes/${a.id}/code`, { method: 'POST', token: trainer })).code,
    send: (days: number[]) => api(`athletes/${a.id}/plan`, { method: 'PUT', token: trainer, body: plan(days) }),
    see: () => api<AthleteDetail>(`athletes/${a.id}`, { token: trainer }),
  }
}
const session = (id: string, over: Partial<Session> = {}): Session => ({
  id, date: '2026-11-10', planDayId: 'plan-1', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app',
  items: [{ exerciseId: 'pec_deck', sets: [{ id: 's', type: 'W', weight: 40, reps: 12 }] }], exerciseIds: ['pec_deck'], ...over,
})

describe('alumno nuevo', () => {
  it('se conecta, usa el plan y queda listo para entrenar, con el aviso aceptado', async () => {
    const s = await setup(), db = open()
    await s.send([1, 4])
    await connect(db, s.code, 777)
    expect(getLink()?.pending?.version).toBe(1)
    expect(await applyPendingPlan(db, TODAY)).toBe(true)
    expect((await db.planDays.toArray()).map((d) => d.weekday).sort()).toEqual([1, 4])
    expect(await db.mesocycles.where('status').equals('active').count()).toBe(1)
    expect((await db.settings.get('app'))?.value.disclaimer).toEqual({ version: 1, at: 777 })
    await sync(db)
    expect((await s.see()).athlete).toMatchObject({ planApplied: 1, planVersion: 1, connected: true })
    expect(getLink()?.pending).toBeUndefined()
  })
  it('celular nuevo: recupera su historial, y el viejo queda desconectado sin perder nada', async () => {
    const s = await setup(), viejo = open(), nuevo = open()
    await connect(viejo, s.code, 1)
    await viejo.exercises.bulkAdd(starterExercises('gym'))
    await viejo.sessions.bulkAdd(Array.from({ length: 60 }, (_, i) => session(`s${i}`, { mesocycleId: 'm' })))
    expect(await sync(viejo)).toBe('ok')
    expect((await s.see()).sessions).toHaveLength(60)
    const viejoLink = getLink()!
    const code = await s.newCode()
    setLink(null)
    // Se corta internet justo después de canjear: la conexión queda y el siguiente intento trae todo.
    intercept = (p) => { if (p.includes('restore')) { online = false; throw new TypeError('corte') } return null }
    await connect(nuevo, code, 1)
    expect(await nuevo.sessions.count()).toBe(0)
    online = true; intercept = null
    expect(await sync(nuevo)).toBe('ok')
    expect(await nuevo.sessions.count()).toBe(60)
    setLink(viejoLink)
    expect(await sync(viejo)).toBe('revoked')
    expect(getLink()).toBeNull()
    expect(await viejo.sessions.count()).toBe(60)
  })
})

describe('sincronizar', () => {
  it('manda solo lo nuevo o corregido, y nunca una sesión en curso', async () => {
    const s = await setup(), db = open()
    await connect(db, s.code, 1)
    await db.sessions.bulkAdd([session('a'), session('b'), session('curso', { status: 'in_progress', finishedAt: null })])
    await sync(db)
    expect((await s.see()).sessions.map((x) => x.id).sort()).toEqual(['a', 'b'])
    const sent: string[][] = []
    const real = fetch
    vi.stubGlobal('fetch', (u: string, i: RequestInit) => { if (u.endsWith('/sync')) sent.push((JSON.parse(i.body as string) as { sessions: Session[] }).sessions.map((x) => x.id)); return real(u, i) })
    await db.sessions.update('a', { planDayId: 'corregida' })
    await sync(db)
    await sync(db)
    expect(sent).toEqual([['a'], []])
    expect((await s.see()).sessions.find((x) => x.id === 'a')?.planDayId).toBe('corregida')
  })
  it('sin internet no pierde nada ni se desconecta; al volver manda todo', async () => {
    const s = await setup(), db = open()
    await connect(db, s.code, 1)
    online = false
    await db.sessions.add(session('offline'))
    expect(await sync(db)).toBe('offline')
    expect(getLink()).not.toBeNull()
    online = true
    // El portal de un wifi que contesta cualquier cosa tampoco desconecta.
    intercept = () => new Response('<html>Iniciá sesión</html>', { status: 401 })
    expect(await sync(db)).toBe('offline')
    expect(getLink()).not.toBeNull()
    intercept = null
    expect(await sync(db)).toBe('ok')
    expect((await s.see()).sessions).toHaveLength(1)
  })
  it('sin entrenador no hace ningún pedido', async () => {
    const db = open()
    await db.sessions.add(session('a'))
    expect(await sync(db)).toBe('none')
    expect(requests).toBe(0)
  })
})

describe('corte por falta de pago (C-03)', () => {
  it('el celular se entera al sincronizar, sin internet vale hasta el permiso, y sin código no se entrena', async () => {
    const s = await setup(), db = open()
    await connect(db, s.code, 1)
    const DAY = 86_400_000, now = Date.now()
    expect(trainBlock(getLink(), now, false)).toBeNull()
    expect(trainBlock(getLink(), now + 13 * DAY, false)).toBeNull()
    expect(trainBlock(getLink(), now + 15 * DAY, false)).toBe('offline')
    await env.DB.prepare('UPDATE trainers SET active = 0 WHERE id = (SELECT trainer_id FROM athletes WHERE id = ?)').bind(s.id).run()
    await sync(db)
    expect(trainBlock(getLink(), now, false)).toBe('account')
    await env.DB.prepare('UPDATE trainers SET active = 1 WHERE id = (SELECT trainer_id FROM athletes WHERE id = ?)').bind(s.id).run()
    await sync(db)
    expect(trainBlock(getLink(), now, false)).toBeNull()
    await disconnect()
    expect(trainBlock(getLink(), now, false)).toBe('no-link')
    expect(trainBlock(null, now, true)).toBeNull()
  })
})

describe('plan nuevo', () => {
  it('no pisa ejercicios del alumno ni su historial, y espera si hay una sesión en curso', async () => {
    const s = await setup(), db = open()
    const mio = { ...starterExercises('gym').find((e) => e.id === 'chest_press_machine')!, name: 'Mi press', increment: 1.25 }
    await db.exercises.add(mio)
    await db.planDays.add({ id: 'lunes_torso', name: 'Viejo', weekday: 1, items: [{ exerciseId: mio.id, sets: 3, alt: [] }] })
    await db.sessions.bulkAdd([session('hist'), session('curso', { status: 'in_progress', finishedAt: null })])
    await s.send([1, 3, 5])
    await connect(db, s.code, 1)
    expect(await applyPendingPlan(db, TODAY)).toBe(false)
    expect((await db.planDays.toArray()).map((d) => d.name)).toEqual(['Viejo'])
    await db.sessions.delete('curso')
    expect(await applyPendingPlan(db, TODAY)).toBe(true)
    expect((await db.planDays.where('weekday').equals(1).first())?.id).toBe('lunes_torso')
    expect(await db.exercises.get(mio.id)).toEqual(mio)
    expect(await db.sessions.get('hist')).toBeDefined()
    const ids = new Set(await db.exercises.toCollection().primaryKeys())
    for (const d of await db.planDays.toArray()) for (const i of d.items) for (const id of [i.exerciseId, ...i.alt]) expect(ids.has(id), id).toBe(true)
  })
})

describe('privacidad', () => {
  it('ni el peso corporal, ni las molestias por zona, ni los ajustes salen del celular; el token no va en el backup', async () => {
    const s = await setup(), db = open()
    const bodies: string[] = []
    const real = fetch
    vi.stubGlobal('fetch', (u: string, i: RequestInit) => { bodies.push(String(i.body ?? '')); return real(u, i) })
    await db.bodyweights.add({ id: 'bw-x', date: TODAY, kg: 87.3 })
    await db.zoneIssues.add({ id: 'z', zone: 'knee', severity: 'dolor', startedOn: TODAY, note: 'ZONA-PRIVADA' })
    await connect(db, s.code, 1)
    await sync(db)
    expect(bodies.join()).not.toMatch(/87\.3|ZONA-PRIVADA|kgPerBrick/)
    expect(JSON.stringify(await exportBackup(db))).not.toContain(getLink()!.token)
  })
  it('molestias, sueño, notas y demás no salen del celular, no provocan envíos y el celular los conserva', async () => {
    const s = await setup(), db = open()
    const bodies: string[] = []
    const real = fetch
    vi.stubGlobal('fetch', (u: string, i: RequestInit) => { bodies.push(String(i.body ?? '')); return real(u, i) })
    const full = session('salud', {
      note: 'SECRETO', readiness: { sleep: 1, energy: 1 }, factors: ['sick'], soreness: { chest: 3 }, offDay: true, feedback: { chest: { pump: 1 } }, setsDelta: { pec_deck: -1 },
      items: [{ exerciseId: 'pec_deck', note: 'SECRETO', pain: 'dolor', sore: 3, sets: [{ id: 's', type: 'W', weight: 40, reps: 12, rir: 2, note: 'SECRETO' }] }],
    })
    await db.exercises.add({ ...starterExercises('gym').find((e) => e.id === 'pec_deck')!, note: 'SECRETO', safetyNote: 'SECRETO', zones: ['knee'] })
    await db.sessions.add(full)
    await connect(db, s.code, 1)
    expect(bodies.join()).toContain('"weight":40')
    expect(bodies.join()).not.toMatch(/SECRETO|readiness|factors|sore|offDay|feedback|setsDelta|pain|dolor|zones/)
    expect(await db.sessions.get('salud')).toEqual(full)
    bodies.length = 0
    await db.sessions.update('salud', { note: 'otra nota' })
    await sync(db)
    expect((JSON.parse(bodies[0]!) as { sessions: unknown[] }).sessions).toEqual([])
  })
  it('importar un backup (reemplazar) no desconecta; desconectarse borra del servidor y no del celular', async () => {
    const s = await setup(), db = open()
    await connect(db, s.code, 1)
    await db.sessions.add(session('a'))
    await sync(db)
    await applyImport(db, (await exportBackup(db)).data, 'replace')
    expect(getLink()).not.toBeNull()
    online = false
    await expect(disconnect()).rejects.toBeInstanceOf(ApiError)
    expect(getLink()).not.toBeNull()
    online = true
    await disconnect()
    expect(getLink()).toBeNull()
    expect((await s.see()).sessions).toEqual([])
    expect(await db.sessions.count()).toBe(1)
  })
})
