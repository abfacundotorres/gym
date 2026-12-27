import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { getDB } from '../../data/db'
import { replacePlan } from '../../data/planRepo'
import { MAX_DAYS, MAX_PRIORITY } from '../../engine/planBuilder'
import { buildSplit, defaultWeekdays, maxSetsFor, splitById, syncDays, withCatalogGaps } from '../../engine/splits'
import { MUSCLE_LABELS, type Muscle, type PlanDay } from '../../engine/types'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { PlanWarning } from '../venta/PlanWarning'
import { DraftPlan } from '../onboarding/DraftPlan'
import { PRIORITY, WEEK } from './options'
import { SplitInfo, splitLine } from './SplitInfo'
import { SESSION_OPEN, usePlanPool } from './usePlanPool'

const LOSE = 'Se pierden los cambios que le hiciste a este plan. ¿Seguir?'

/** Un plan prearmado (D-138) o uno desde cero (`cero`): días, ejercicios editables y recién ahí reemplaza el actual. */
export function SplitPage() {
  const { splitId } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const data = usePlanPool()
  const split = splitById(splitId)
  const blank = splitId === 'cero'
  const [picked, setPicked] = useState<number[] | null>(null)
  const [priority, setPriority] = useState<Muscle[]>([])
  const [edited, setEdited] = useState<PlanDay[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const max = split ? split.templates.length : MAX_DAYS
  const days = picked ?? (split && data ? defaultWeekdays(split.templates.length, data.current.map((d) => d.weekday)) : [1, 3, 5])
  const build = (): PlanDay[] => {
    if (!data) return []
    if (!split) return syncDays([], days)
    const cap = maxSetsFor({ level: params.get('nivel') === 'new' ? 'new' : 'trained', short: params.get('corto') === '1' })
    return buildSplit(split, { weekdays: days, priority, exercises: withCatalogGaps(data.exercises, split.templates), usage: data.usage, volumeTarget: data.settings.volumeTarget, maxSets: cap }, data.current)
      .map((d) => ({ ...d, id: `plan-${d.weekday}` }))
  }

  if (!data) return null
  if (!split && !blank) return <p className="text-slate-400">Ese plan no existe. <Link to="/plan/armar" className="text-accent">Ver los planes</Link></p>
  const plan = edited ?? build()

  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : days.length >= max ? days : [...days, d]
    if (next === days) return
    if (blank) {
      const gone = plan.find((x) => x.weekday === d && x.items.length > 0)
      if (gone && !confirm(`Se pierde lo que armaste en ${gone.name}. ¿Sacarlo?`)) return
      setEdited(syncDays(plan, next))
    } else {
      if (edited && !confirm(LOSE)) return
      setEdited(null)
    }
    setPicked(next)
  }
  const togglePriority = (m: Muscle) => {
    if (!priority.includes(m) && priority.length >= MAX_PRIORITY) return
    if (edited && !confirm(LOSE)) return
    setEdited(null)
    setPriority(priority.includes(m) ? priority.filter((x) => x !== m) : [...priority, m])
  }
  const missingDays = split ? max - days.length : 0
  const ready = plan.length > 0 && missingDays === 0 && plan.every((d) => d.items.length > 0)

  async function apply() {
    if (busy || !confirm(`Esto reemplaza tu plan actual (${data!.current.length} días) por este. El historial y el mesociclo siguen igual. ¿Seguro?`)) return
    setBusy(true)
    setMsg('')
    try {
      const ok = await replacePlan(getDB(), plan.map((d, i) => ({ ...d, name: d.name.trim() || `Día ${i + 1}` })), data!.pool)
      if (ok) { nav('/plan'); return }
      setMsg(SESSION_OPEN)
    } catch {
      setMsg('No se pudo guardar el plan. Probá de nuevo.')
    }
    setBusy(false)
  }

  return (
    <section className="space-y-4">
      <Link to={`/plan/armar?${params}`} className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Planes</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">{split?.name ?? 'Plan desde cero'}</h1>
        <p className="text-sm text-slate-400">{split ? split.summary : 'Elegí los días y sumá los ejercicios que quieras en cada uno.'}</p>
        {split && <p className="text-xs text-slate-400">{splitLine(split)}</p>}
      </header>
      <PlanWarning />
      {split && (
        <details className="rounded-2xl bg-surface p-4 ring-1 ring-line">
          <summary className="-m-4 flex min-h-13 cursor-pointer items-center p-4 text-sm font-medium">A favor, en contra y para quién</summary>
          <div className="pt-4"><SplitInfo split={split} /></div>
        </details>
      )}

      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">{split ? `Qué días (${max})` : `Qué días (hasta ${MAX_DAYS})`}</p>
        <div role="group" aria-label="Días" className="flex flex-wrap gap-1.5">
          {WEEK.map(([d, label]) => <Chip key={d} active={days.includes(d)} onClick={() => toggleDay(d)}>{label}</Chip>)}
        </div>
        {split && days.length >= max && max < 7 && <p className="text-xs text-slate-400">Para cambiar un día, primero desmarcá otro.</p>}
      </Card>
      {split && (
        <Card className="space-y-2">
          <p className="eyebrow text-slate-400">Qué querés priorizar (hasta {MAX_PRIORITY}, opcional)</p>
          <div role="group" aria-label="Prioridad" className="flex flex-wrap gap-1.5">
            {PRIORITY.map((m) => <Chip key={m} active={priority.includes(m)} onClick={() => togglePriority(m)}>{MUSCLE_LABELS[m]}</Chip>)}
          </div>
        </Card>
      )}

      {missingDays > 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-sm text-slate-400">{missingDays === 1 ? 'Falta elegir 1 día.' : `Faltan elegir ${missingDays} días.`}</p>
      ) : plan.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-sm text-slate-400">Elegí al menos un día.</p>
      ) : (
        <>
          <p className="text-xs text-slate-400">Tocá un ejercicio para cambiarlo o sacarlo. {split ? 'Se usan tus ejercicios más hechos; los marcados "nuevo" se suman a tu lista al guardar.' : ''}</p>
          <DraftPlan plan={plan} exercises={data.pool} own={data.own} pace={data.pace} onChange={setEdited} />
        </>
      )}
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
      <Button variant="primary" className="w-full" disabled={!ready || busy} onClick={() => void apply()}>{ready ? 'Usar este plan' : 'Falta completar días'}</Button>
    </section>
  )
}
