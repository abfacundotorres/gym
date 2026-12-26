import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { getSettings } from '../../data/backup'
import { getDB } from '../../data/db'
import { availableCatalog } from '../../engine/catalog'
import { paceOf } from '../../engine/timeCap'
import type { Exercise } from '../../engine/types'

/** Lo que hace falta para armar un plan: tus ejercicios, los del catálogo que no tenés, cuánto usaste cada uno y tu plan de hoy. */
export function usePlanPool() {
  const db = getDB()
  const data = useLiveQuery(async () => ({
    exercises: await db.exercises.toArray(),
    sessions: await db.sessions.toArray(),
    settings: await getSettings(db),
    current: await db.planDays.orderBy('weekday').toArray(),
    meso: await db.mesocycles.where('status').equals('active').first(),
  }))
  return useMemo(() => {
    if (!data) return null
    const usage = new Map<string, number>()
    for (const s of data.sessions) for (const it of s.items) if (it.sets.length) usage.set(it.exerciseId, (usage.get(it.exerciseId) ?? 0) + 1)
    const active = data.exercises.filter((e) => !e.archived)
    const pool: Exercise[] = [...active, ...availableCatalog(data.exercises).map((c) => structuredClone(c))]
    return { ...data, usage, pool, own: new Set(data.exercises.map((e) => e.id)), pace: paceOf(data.sessions, new Map(data.exercises.map((e) => [e.id, e]))).factor }
  }, [data])
}

export const SESSION_OPEN = 'Hay una sesión en curso: terminala o descartala antes de cambiar el plan.'
