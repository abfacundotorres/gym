import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getDB } from '../../data/db'
import { addPlanDay } from '../../data/planRepo'
import { buildDay, DAY_TEMPLATES, withCatalogGaps } from '../../engine/splits'
import type { PlanDay } from '../../engine/types'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { DraftPlan } from '../onboarding/DraftPlan'
import { WEEK } from './options'
import { SESSION_OPEN, usePlanPool } from './usePlanPool'

/** Sumar un día al plan (D-137): desde cero o partiendo de uno prearmado. El resto del plan no cambia. */
export function AddDayPage() {
  const nav = useNavigate()
  const data = usePlanPool()
  const [picked, setPicked] = useState<number | null>(null)
  const [base, setBase] = useState<string | null>(null)
  const [draft, setDraft] = useState<Omit<PlanDay, 'id' | 'weekday'>>({ name: 'Mi rutina', items: [] })
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  if (!data) return null

  const free = WEEK.filter(([d]) => !data.current.some((p) => p.weekday === d))
  const weekday = picked ?? free[0]?.[0]
  if (weekday == null) return <p className="text-slate-400">Tu plan ya tiene los siete días. <Link to="/plan" className="text-accent">Volver al plan</Link></p>
  const day: PlanDay = { ...draft, id: `plan-${weekday}`, weekday }

  const start = (name: string | null) => {
    if (name === base || (touched && !confirm('Se pierden los cambios que le hiciste a este día. ¿Seguir?'))) return
    const t = DAY_TEMPLATES.find((x) => x.name === name)
    setBase(name)
    setTouched(false)
    setDraft(t ? buildDay(t, weekday, { priority: [], exercises: withCatalogGaps(data.exercises, [t]), usage: data.usage, volumeTarget: data.settings.volumeTarget }) : { name: 'Mi rutina', items: [] })
  }
  async function save() {
    if (busy) return
    setBusy(true)
    setMsg('')
    try {
      if (await addPlanDay(getDB(), { name: draft.name, items: draft.items, weekday: weekday! }, data!.pool)) { nav('/plan'); return }
      setMsg(SESSION_OPEN)
    } catch {
      setMsg('No se pudo guardar el día. Probá de nuevo.')
    }
    setBusy(false)
  }

  return (
    <section className="space-y-4">
      <Link to="/plan" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Plan</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Agregar un día</h1>
        <p className="text-sm text-slate-400">Se repite todas las semanas. Si es solo por hoy, usá <Link to="/extra" className="inline-flex min-h-11 items-center py-1 text-accent">Sesión extra</Link>.</p>
      </header>
      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Qué día</p>
        <div role="group" aria-label="Día de la semana" className="flex flex-wrap gap-1.5">
          {free.map(([d, label]) => <Chip key={d} active={weekday === d} onClick={() => setPicked(d)}>{label}</Chip>)}
        </div>
      </Card>
      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Desde dónde empezar</p>
        <div role="group" aria-label="Punto de partida" className="flex flex-wrap gap-1.5">
          <Chip active={base === null} onClick={() => start(null)}>De cero</Chip>
          {DAY_TEMPLATES.map((t) => <Chip key={t.name} active={base === t.name} onClick={() => start(t.name)}>{t.name}</Chip>)}
        </div>
      </Card>
      <DraftPlan plan={[day]} exercises={data.pool} own={data.own} pace={data.pace} onChange={(p) => { setDraft({ name: p[0]!.name, items: p[0]!.items }); setTouched(true) }} />
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
      <Button variant="primary" className="w-full" disabled={!draft.items.length || busy} onClick={() => void save()}>Agregar al plan</Button>
    </section>
  )
}
