import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getDB } from '../../data/db'
import { BlockedPage } from '../coach/BlockedPage'
import { useTrainBlock } from '../coach/useTrainBlock'
import { useExerciseMap } from '../../data/hooks'
import { addCatalogExercise } from '../../data/exerciseRepo'
import { activeSession, startExtraSession } from '../../data/sessionRepo'
import { availableCatalog, type CatalogEntry } from '../../engine/catalog'
import { dayLabel } from '../../engine/dayLabel'
import { formatDDMM, toISODate, weekdayOf, WEEKDAYS_ES } from '../../engine/dates'
import { makeupBase } from '../../engine/makeup'
import { mesocycleWeek, pausedWeeks } from '../../engine/periodization'
import { BottomBar } from '../../ui/BottomBar'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

const SHOWN = 6
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Sesión extra (D-130): elegís qué ejercicios hacer hoy; si el último día del plan dejó cosas sin hacer, arranca con esas. */
export function ExtraSessionPage() {
  const navigate = useNavigate()
  const today = toISODate(new Date())
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => {
    const db = getDB()
    const [planDays, sessions, meso, active] = await Promise.all([
      db.planDays.orderBy('weekday').toArray(),
      db.sessions.where('status').equals('finished').toArray(),
      db.mesocycles.where('status').equals('active').first(),
      activeSession(db),
    ])
    return { planDays, sessions, meso, active }
  })
  const [dayId, setDayId] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [picked, setPicked] = useState<Record<string, CatalogEntry>>({})
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const block = useTrainBlock()
  if (!data || !exercises) return null
  const { planDays, sessions, meso, active } = data
  const base = makeupBase(sessions, planDays, today)
  const day = planDays.find((p) => p.id === (dayId ?? base?.planDayId)) ?? planDays.find((p) => p.weekday === weekdayOf(today)) ?? planDays[0]
  const list = chosen ?? (base && day && base.planDayId === day.id ? base.pending : [])
  const pending = new Set(base && day && base.planDayId === day.id ? base.pending : [])
  const name = (id: string) => exercises.get(id)?.name ?? picked[id]?.name ?? id
  const extraIds = list.filter((id) => !day?.items.some((i) => i.exerciseId === id))
  const toggle = (id: string) => setChosen(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const match = (n: string) => !q.trim() || norm(n).includes(norm(q.trim()))
  const others = [...exercises.values()].filter((e) => !e.archived && !e.cardio && !list.includes(e.id) && !day?.items.some((i) => i.exerciseId === e.id) && match(e.name)).sort((a, b) => a.name.localeCompare(b.name))
  const catalog = availableCatalog(exercises.values()).filter((c) => !list.includes(c.id) && match(c.name))

  if (block && !active) return <BlockedPage block={block} />

  async function start() {
    if (!day || list.length === 0 || busy) return
    setBusy(true)
    const db = getDB()
    for (const id of list) if (picked[id]) await addCatalogExercise(db, picked[id]!)
    const week = meso ? mesocycleWeek(meso, today, pausedWeeks(meso, sessions, today)) : null
    const s = await startExtraSession(db, { planDayId: day.id, exerciseIds: list, date: today, mesocycleId: week && meso ? meso.id : null, deload: !!week?.isDeload })
    navigate(`/sesion/${s.id}`)
  }

  if (active) {
    return (
      <section className="space-y-4">
        <Link to="/" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Hoy</Link>
        <h1 className="title text-3xl">Sesión extra</h1>
        <p className="text-sm text-slate-300">Ya tenés una sesión en curso. Terminala o descartala para armar otra.</p>
        <Link to={`/sesion/${active.id}`} className="flex min-h-13 items-center justify-center rounded-2xl bg-accent-solid px-4 font-bold text-on-accent">Volver a la sesión</Link>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <Link to="/" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Hoy</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Sesión extra</h1>
        <p className="text-xs text-slate-400">Elegí qué hacer hoy. No cuenta como una sesión del plan en la adherencia ni en el desgaste habitual del día.</p>
      </header>

      {base && (
        <p role="status" className="rounded-2xl bg-accent/10 p-3 text-sm ring-1 ring-accent/40">
          Del {WEEKDAYS_ES[weekdayOf(base.date)]!.toLowerCase()} {formatDDMM(base.date)} quedó pendiente: {base.pending.map(name).join(', ')}. Los dejé elegidos; cambialo como quieras.
        </p>
      )}

      <Card className="space-y-2">
        <h2 className="font-semibold">Parte de este día</h2>
        <div role="group" aria-label="Día de partida" className="flex flex-wrap gap-1.5">
          {planDays.map((p) => <Chip key={p.id} compact active={p.id === day?.id} onClick={() => { setDayId(p.id); setChosen(null) }}>{dayLabel(p, planDays)}</Chip>)}
        </div>
        <ul className="space-y-1.5" aria-label="Ejercicios del día">
          {day?.items.map((i) => (
            <li key={i.exerciseId}>
              <Button role="checkbox" aria-checked={list.includes(i.exerciseId)} className="w-full min-w-0 justify-between gap-2 text-left" variant={list.includes(i.exerciseId) ? 'primary' : 'secondary'} onClick={() => toggle(i.exerciseId)}>
                <span className="min-w-0 flex-1 truncate">{list.includes(i.exerciseId) ? '✓ ' : ''}{name(i.exerciseId)}</span>
                {pending.has(i.exerciseId) && <span className="shrink-0 text-xs">pendiente</span>}
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">Otros ejercicios</h2>
        <input aria-label="Buscar otro ejercicio" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ej.: lateral, gemelo)" className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
        <ul className="space-y-1.5">
          {others.slice(0, SHOWN).map((e) => (
            <li key={e.id}><Button className="w-full justify-start text-left" onClick={() => toggle(e.id)}>+ {e.name}</Button></li>
          ))}
          {catalog.slice(0, SHOWN).map((c) => (
            <li key={c.id}><Button className="w-full justify-start text-left" onClick={() => { setPicked({ ...picked, [c.id]: c }); toggle(c.id) }}>+ {c.name} <span className="text-xs text-slate-400">(catálogo)</span></Button></li>
          ))}
        </ul>
        {others.length + catalog.length === 0 && <p className="text-xs text-slate-400">No hay ninguno con ese nombre.</p>}
      </Card>

      {extraIds.length > 0 && (
        <Card className="space-y-2" aria-label="Sumados de otros">
          <h2 className="font-semibold">Sumados ({extraIds.length})</h2>
          <ol className="space-y-1 text-sm" aria-label="Ejercicios sumados">
            {extraIds.map((id) => (
              <li key={id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{name(id)}</span>
                <button type="button" aria-label={`Sacar ${name(id)}`} className="min-h-11 shrink-0 px-3 text-slate-400" onClick={() => toggle(id)}>✕</button>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <p className="text-xs text-slate-400">Entran con las series de su día del plan (3 si no están ahí). Los que ya tienen historial traen su sugerencia de carga.</p>
      <BottomBar>
        <Button variant="primary" className="w-full" disabled={list.length === 0 || busy} onClick={() => void start()}>
          {list.length === 0 ? 'Elegí al menos un ejercicio' : `Empezar sesión extra (${list.length})`}
        </Button>
      </BottomBar>
    </section>
  )
}
