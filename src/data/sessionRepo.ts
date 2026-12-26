import { isDeloadWeek, postponeDeload } from '../engine/periodization'
import { newSessionItems, removeSessionItem } from '../engine/session'
import { factorEffect, type Factor } from '../engine/factors'
import { deloadKind } from '../engine/deloadMix'
import { rampDelta } from '../engine/ramp'
import { rirForExercise } from '../engine/effort'
import { restBetween } from '../engine/rest'
import { soreLevelFor, type SorenessMap } from '../engine/soreness'
import { groupItems, ungroupItems } from '../engine/superset'
import type { Muscle, MuscleFeedback, PlanDay, Readiness, Session, SessionItem, SetEntry } from '../engine/types'
import type { ISODate } from '../engine/dates'
import { SETTINGS_KEY, type GymDB } from './db'

export const newId = () => crypto.randomUUID()

export async function activeSession(db: GymDB): Promise<Session | undefined> {
  return db.sessions.where('status').equals('in_progress').first()
}

export async function startSession(
  db: GymDB,
  plan: PlanDay,
  date: ISODate,
  mesocycleId: string | null,
  readiness?: Readiness,
  now = Date.now(),
  deload = false,
  short = false,
  comebackDays?: number,
  /** Cómo llegás hoy (D-90): agujetas por músculo y si venís a duras penas. */
  today: { soreness?: SorenessMap; offDay?: boolean; factors?: Factor[]; targetRir?: number | null; rampWeek?: number | null; timeCap?: Session['timeCap'] } = {},
): Promise<Session> {
  const soreness = today.soreness && Object.keys(today.soreness).length ? today.soreness : undefined
  // Ajustada al tiempo (D-141): solo los ejercicios que entran.
  const cap = today.timeCap
  const items = newSessionItems(plan, short).filter((i) => !cap || cap.sets[i.exerciseId] != null)
  if (soreness) {
    const exs = await db.exercises.bulkGet(items.map((i) => i.exerciseId))
    items.forEach((it, i) => { const lvl = exs[i] ? soreLevelFor(exs[i]!, soreness) : undefined; if (lvl) it.sore = lvl })
  }
  // Meta de RIR por tipo de ejercicio (D-103): solo se guarda en el ítem si difiere de la de la sesión.
  if (today.targetRir != null && !deload && comebackDays == null) {
    const base = today.targetRir
    const exs = await db.exercises.bulkGet(items.map((i) => i.exerciseId))
    items.forEach((it, i) => { if (exs[i]) { const r = rirForExercise(base, exs[i]!); if (r !== base) it.targetRir = r } })
  }
  // Series de hoy según cómo viene cada músculo (D-93): se deciden acá y quedan fijas en la sesión.
  const setsDelta: Record<string, 1 | -1> = {}
  if (today.rampWeek != null && !cap && !deload && comebackDays == null) {
    const finished = await db.sessions.where('status').equals('finished').toArray()
    for (const pi of plan.items) {
      const it = items.find((i) => i.exerciseId === pi.exerciseId)
      const ex = it ? await db.exercises.get(pi.exerciseId) : undefined
      if (!it || !ex) continue
      const d = rampDelta({ ex, planned: pi.sets, week: today.rampWeek, sessions: finished, today: date, ...(it.sore ? { sore: it.sore } : {}), ...(today.offDay || factorEffect(today.factors).hold ? { offDay: true } : {}) })
      if (d) setsDelta[pi.exerciseId] = d
    }
  }
  // Deload por ejercicio (D-100): los que vienen fáciles y sin estancarse bajan solo las series, no la carga.
  const lightDeload: string[] = []
  if (deload) {
    const finished = await db.sessions.where('status').equals('finished').toArray()
    const kgPerBrick = (await db.settings.get(SETTINGS_KEY))?.value.kgPerBrick ?? 4.2
    const phase = mesocycleId ? (await db.mesocycles.get(mesocycleId))?.phase : undefined
    for (const pi of plan.items) {
      const ex = await db.exercises.get(pi.exerciseId)
      if (ex && deloadKind(ex, finished, date, kgPerBrick, phase) === 'light') lightDeload.push(pi.exerciseId)
    }
  }
  const s: Session = {
    id: `s-${date}-${newId().slice(0, 8)}`,
    date,
    planDayId: plan.id,
    mesocycleId,
    note: '',
    startedAt: now,
    finishedAt: null,
    status: 'in_progress',
    source: 'app',
    items,
    exerciseIds: items.map((i) => i.exerciseId),
    ...(readiness ? { readiness } : {}),
    ...(deload ? { deload: true } : {}),
    ...(short ? { short: true } : {}),
    ...(cap ? { timeCap: cap } : {}),
    ...(today.offDay ? { offDay: true } : {}),
    ...(today.factors?.length ? { factors: today.factors } : {}),
    ...(Object.keys(setsDelta).length ? { setsDelta } : {}),
    ...(lightDeload.length ? { lightDeload } : {}),
    ...(today.targetRir != null && !deload && comebackDays == null ? { targetRir: today.targetRir } : {}),
    ...(soreness ? { soreness } : {}),
    ...(comebackDays != null ? { comebackDays } : {}),
  }
  await db.sessions.add(s)
  return s
}

/** Modifica un item de la sesión de forma atómica. */
async function mutateItem(db: GymDB, sessionId: string, index: number, fn: (it: SessionItem) => SessionItem): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s || !s.items[index]) throw new Error('Sesión o ejercicio inexistente')
    await putItems(db, s, s.items.map((it, i) => (i === index ? fn(it) : it)))
  })
}

const putItems = (db: GymDB, s: Session, items: SessionItem[]) =>
  db.sessions.put({ ...s, items, exerciseIds: [...new Set(items.map((i) => i.exerciseId))] })

function appendSet(it: SessionItem, set: Omit<SetEntry, 'id'>, now: number): SessionItem {
  const { skipped: _skipped, ...rest } = it
  const doneAt = set.doneAt ?? now
  // Descanso = tiempo desde la serie anterior de este mismo ejercicio (D-44). En una superserie es lo que tardó la ronda.
  const rest_ = set.restSec ?? restBetween(it.sets.at(-1)?.doneAt, doneAt)
  const entry: SetEntry = { ...set, id: newId(), doneAt, ...(rest_ != null ? { restSec: rest_ } : {}) }
  return { ...rest, sets: [...it.sets, entry] }
}

export function addSet(db: GymDB, sessionId: string, index: number, set: Omit<SetEntry, 'id'>, now = Date.now()): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => appendSet(it, set, now))
}

/** Guarda una ronda de superserie: una serie por ejercicio, todas juntas en una sola escritura (D-66). */
export async function addRound(db: GymDB, sessionId: string, entries: { index: number; set: Omit<SetEntry, 'id'> }[], now = Date.now()): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) throw new Error('Sesión inexistente')
    if (entries.some((e) => !s.items[e.index])) throw new Error('Ejercicio inexistente')
    await putItems(db, s, s.items.map((it, i) => { const e = entries.find((x) => x.index === i); return e ? appendSet(it, e.set, now) : it }))
  })
}

/** Agrupa los ejercicios elegidos en una superserie. Devuelve el índice donde empieza el grupo. */
export async function groupSessionItems(db: GymDB, sessionId: string, indexes: number[]): Promise<number> {
  return db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) throw new Error('Sesión inexistente')
    await putItems(db, s, groupItems(s.items, indexes, `g-${newId().slice(0, 8)}`))
    return Math.min(...indexes)
  })
}

export async function ungroupSessionItems(db: GymDB, sessionId: string, groupId: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) throw new Error('Sesión inexistente')
    await putItems(db, s, ungroupItems(s.items, groupId))
  })
}

export function updateSet(db: GymDB, sessionId: string, index: number, setId: string, patch: Partial<SetEntry>): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => ({
    ...it,
    sets: it.sets.map((s) => {
      if (s.id !== setId) return s
      const next = { ...s, ...patch }
      for (const k of Object.keys(next) as (keyof SetEntry)[]) if (next[k] === undefined) delete next[k]
      return next
    }),
  }))
}

export function deleteSet(db: GymDB, sessionId: string, index: number, setId: string): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => ({ ...it, sets: it.sets.filter((s) => s.id !== setId) }))
}

export function setSkipped(db: GymDB, sessionId: string, index: number, skipped: boolean): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => {
    const { skipped: _s, ...rest } = it
    return skipped ? { ...rest, skipped: true } : rest
  })
}

export function setItemNote(db: GymDB, sessionId: string, index: number, note: string): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => {
    const { note: _n, ...rest } = it
    return note.trim() ? { ...rest, note: note.trim() } : rest
  })
}

export async function finishSession(db: GymDB, sessionId: string, note: string, now = Date.now()): Promise<void> {
  await db.sessions.update(sessionId, { status: 'finished', finishedAt: now, note: note.trim() })
}

/**
 * Cierra una sesión que quedó abierta de un día anterior: termina en la última serie registrada
 * (no "ahora"), así la duración del resumen no se infla con los días que pasaron.
 */
export async function finishStaleSession(db: GymDB, session: Session): Promise<void> {
  const last = Math.max(0, ...session.items.flatMap((i) => i.sets.map((s) => s.doneAt ?? 0)))
  await finishSession(db, session.id, session.note ?? '', last || session.startedAt || Date.now())
}

export async function discardSession(db: GymDB, sessionId: string): Promise<void> {
  await db.sessions.delete(sessionId)
}

/** Ítem vacío para entrar en lugar de `origin`, con las agujetas y la meta de RIR que le tocan. */
async function swapItem(db: GymDB, s: Session, toId: string, origin: string): Promise<SessionItem> {
  const toEx = s.soreness || s.targetRir != null ? await db.exercises.get(toId) : undefined
  const sore = toEx ? soreLevelFor(toEx, s.soreness) : undefined
  const rir = toEx && s.targetRir != null ? rirForExercise(s.targetRir, toEx) : undefined
  return { exerciseId: toId, sets: [], ...(rir != null && rir !== s.targetRir ? { targetRir: rir } : {}), ...(origin !== toId ? { swappedFrom: origin } : {}), ...(sore ? { sore } : {}) }
}

/**
 * "Ocupado → alternativa" (§6.5): si el ejercicio no tiene series, se reemplaza por la variante;
 * si ya tiene, se agrega la variante a continuación. Si la variante ya está en la sesión se vuelve a esa en vez de duplicarla
 * (D-134), y el actual se saca si estaba vacío. Devuelve el índice a abrir.
 */
export async function swapExercise(db: GymDB, sessionId: string, index: number, toId: string): Promise<number> {
  let target = index
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const s = await db.sessions.get(sessionId)
    const it = s?.items[index]
    if (!s || !it) throw new Error('Sesión o ejercicio inexistente')
    const found = s.items.findIndex((x, i) => i !== index && x.exerciseId === toId)
    if (found >= 0) {
      const { skipped: _s, ...back } = s.items[found]!
      const next = { ...s, items: s.items.map((x, i) => (i === found ? back : x)) }
      const removed = removeSessionItem(next, index)
      target = removed && found > index ? found - 1 : found
      await db.sessions.put(removed ?? next)
      return
    }
    const fresh = await swapItem(db, s, toId, it.swappedFrom ?? it.exerciseId)
    const items = [...s.items]
    if (it.sets.length === 0) items[index] = fresh
    else {
      items.splice(index + 1, 0, fresh)
      target = index + 1
    }
    await putItems(db, s, items)
  })
  return target
}

/**
 * Pasa todas las series de un ejercicio a otro (D-134), para cuando se cargaron en el que no era. Vale también en sesiones terminadas.
 * Los números no se convierten. Si el destino ya está en la sesión se juntan ahí, por hora, y se sacan sus copias vacías. Devuelve el índice del destino.
 */
export async function moveSets(db: GymDB, sessionId: string, index: number, toId: string): Promise<number> {
  return db.transaction('rw', db.sessions, db.exercises, async () => {
    const s = await db.sessions.get(sessionId)
    const it = s?.items[index]
    if (!s || !it) throw new Error('Sesión o ejercicio inexistente')
    if (it.exerciseId === toId || it.sets.length === 0) return index
    if (!(await db.exercises.get(toId))) throw new Error('Ejercicio inexistente')
    const { targetRir: _r, sore: _so, swappedFrom: _f, exerciseId: _e, sets, ...keep } = it
    const found = s.items.findIndex((x) => x.exerciseId === toId)
    let next: Session
    if (found < 0) {
      const fresh = await swapItem(db, s, toId, it.swappedFrom ?? it.exerciseId)
      next = { ...s, items: s.items.map((x, i) => (i === index ? { ...keep, ...fresh, sets } : x)) }
    } else {
      const { skipped: _s, ...dest } = s.items[found]!
      const notes = [dest.note, it.note].filter(Boolean).join(' · ')
      const pain = [dest.pain, it.pain].includes('dolor') ? 'dolor' as const : (dest.pain ?? it.pain)
      const merged: SessionItem = { ...dest, sets: [...dest.sets, ...sets].sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0)), ...(notes ? { note: notes } : {}), ...(pain ? { pain } : {}) }
      next = { ...s, items: s.items.map((x, i) => (i === found ? merged : i === index ? { ...x, sets: [] } : x)) }
      for (let i = next.items.length - 1; i >= 0; i--) if (i !== found && (i === index || (next.items[i]!.exerciseId === toId && next.items[i]!.sets.length === 0))) next = removeSessionItem(next, i) ?? next
    }
    const extra = s.extras?.[it.exerciseId]
    if (extra != null && !next.items.some((x) => x.exerciseId === it.exerciseId)) {
      const { [it.exerciseId]: _x, ...rest } = s.extras!
      next = { ...next, extras: { [toId]: extra, ...rest } }
    }
    await putItems(db, next, next.items)
    return next.items.findIndex((x) => x.exerciseId === toId && x.sets.length > 0)
  })
}

/**
 * Empieza una sesión extra (D-130) con los ejercicios elegidos, en ese orden. `planDayId` es el día del que parte (nombre y opciones).
 * Los que están en ese día traen sus series del plan; los demás, 3. Sin ajustes de hoy (agujetas, RIR de la semana): es lo que armaste vos.
 */
export async function startExtraSession(
  db: GymDB,
  input: { planDayId: string; exerciseIds: string[]; date: ISODate; mesocycleId: string | null; deload?: boolean },
  now = Date.now(),
): Promise<Session> {
  const ids = [...new Set(input.exerciseIds)]
  if (ids.length === 0) throw new Error('Elegí al menos un ejercicio')
  const day = await db.planDays.get(input.planDayId)
  const extras: Record<string, number> = {}
  for (const id of ids) extras[id] = day?.items.find((i) => i.exerciseId === id)?.sets ?? 3
  const items: SessionItem[] = ids.map((exerciseId) => ({ exerciseId, sets: [] }))
  const s: Session = {
    id: `s-${input.date}-${newId().slice(0, 8)}`,
    date: input.date,
    planDayId: input.planDayId,
    mesocycleId: input.mesocycleId,
    note: '',
    startedAt: now,
    finishedAt: null,
    status: 'in_progress',
    source: 'app',
    items,
    exerciseIds: ids,
    extra: true,
    extras,
    ...(input.deload ? { deload: true } : {}),
  }
  await db.sessions.add(s)
  return s
}

/**
 * Suma a la sesión en curso un ejercicio que no está en el plan (D-129), al final. Solo vale para hoy: el plan no cambia.
 * Si ya está en la sesión no hace nada y devuelve su lugar. Devuelve el índice del ejercicio.
 */
export async function addExtraExercise(db: GymDB, sessionId: string, exerciseId: string, sets = 3): Promise<number> {
  let index = 0
  await db.transaction('rw', db.sessions, db.exercises, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) throw new Error('Sesión inexistente')
    const found = s.items.findIndex((i) => i.exerciseId === exerciseId)
    if (found >= 0) { index = found; return }
    const ex = await db.exercises.get(exerciseId)
    if (!ex) throw new Error('Ejercicio inexistente')
    const sore = soreLevelFor(ex, s.soreness)
    const rir = s.targetRir != null ? rirForExercise(s.targetRir, ex) : undefined
    const fresh: SessionItem = { exerciseId, sets: [], ...(rir != null && rir !== s.targetRir ? { targetRir: rir } : {}), ...(sore ? { sore } : {}) }
    const items = [...s.items, fresh]
    index = items.length - 1
    await db.sessions.put({ ...s, items, exerciseIds: [...new Set(items.map((i) => i.exerciseId))], extras: { ...(s.extras ?? {}), [exerciseId]: sets } })
  })
  return index
}

/** Guarda (o saca, con `value` null) una respuesta de pump o de carga de un músculo en la sesión (D-92). */
export async function setFeedback(db: GymDB, sessionId: string, muscle: Muscle, field: 'pump' | 'work', value: 1 | 2 | 3 | null): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) throw new Error('Sesión inexistente')
    const { [field]: _old, ...rest } = s.feedback?.[muscle] ?? {}
    const next: MuscleFeedback = value ? { ...rest, [field]: value } : rest
    const { [muscle]: _m, ...others } = s.feedback ?? {}
    const feedback = Object.keys(next).length ? { ...others, [muscle]: next } : others
    const { feedback: _f, ...base } = s
    await db.sessions.put(Object.keys(feedback).length ? { ...base, feedback } : base)
  })
}

/** Marca o desmarca molestia o dolor en el ejercicio (D-52). */
export function setItemPain(db: GymDB, sessionId: string, index: number, pain: 'molestia' | 'dolor' | null): Promise<void> {
  return mutateItem(db, sessionId, index, (it) => {
    const { pain: _p, ...rest } = it
    return pain ? { ...rest, pain } : rest
  })
}

/**
 * "Entrenar normal" (D-85): la sesión deja de ser de deload (vuelven las series, la carga y el rest-pause y los drops) y, si la semana
 * figuraba como de deload, el deload pasa a la semana siguiente para que las próximas sesiones también sean normales.
 */
export async function trainNormal(db: GymDB, sessionId: string): Promise<void> {
  await db.transaction('rw', db.sessions, db.mesocycles, async () => {
    const s = await db.sessions.get(sessionId)
    if (!s) return
    const { deload: _d, ...rest } = s
    await db.sessions.put(rest)
    const meso = await db.mesocycles.where('status').equals('active').first()
    if (meso && isDeloadWeek(meso, await db.sessions.toArray(), s.date)) await db.mesocycles.put(postponeDeload(meso, s.date))
  })
}

/** Saca de la sesión en curso un ejercicio sin series (D-131). Devuelve false si no se puede (no existe o ya tiene series). */
export async function removeItem(db: GymDB, sessionId: string, index: number): Promise<boolean> {
  return db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(sessionId)
    const next = s && s.status === 'in_progress' ? removeSessionItem(s, index) : null
    if (!next) return false
    await db.sessions.put(next)
    return true
  })
}
