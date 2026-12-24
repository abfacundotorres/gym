import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, errorText } from '../../coach/api'
import { coachExercises, planPayload } from '../../coach/plan'
import type { AthleteDetail, AthletesResponse } from '../../coach/protocol'
import { blankPlan, starterPlan, type Gear, type Level } from '../../engine/onboarding'
import type { Exercise, PlanDay } from '../../engine/types'
import { BottomBar } from '../../ui/BottomBar'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { DraftPlan } from '../onboarding/DraftPlan'
import { WEEK } from '../plan/options'
import { useRemote } from './useRemote'

const LEVELS: [Level, string][] = [['new', 'Recién empieza'], ['trained', 'Ya entrena']]
const GEARS: [Gear, string][] = [['gym', 'Gimnasio'], ['barbell', 'Barra en casa'], ['dumbbells', 'Mancuernas']]

export function AthletePlanPage() {
  const { id = '' } = useParams()
  const { data, error, reload } = useRemote<AthleteDetail>(`athletes/${id}`)
  if (!data) return <section className="space-y-4">{error ? <><p role="alert" className="text-sm text-red-300">{error}</p><Button className="w-full" onClick={reload}>Reintentar</Button></> : <p className="text-sm text-slate-400">Cargando…</p>}</section>
  return <Editor key={id} detail={data} />
}

/** Editor del plan de un alumno (C-02): proponer, copiar de otro o armar a mano, y mandarlo. El borrador vive en la pantalla hasta mandarlo. */
function Editor({ detail }: { detail: AthleteDetail }) {
  const { athlete } = detail
  const navigate = useNavigate()
  const others = useRemote<AthletesResponse>('athletes').data?.athletes.filter((a) => a.id !== athlete.id && a.planVersion > 0) ?? []
  // Se fija al entrar: si la pantalla vuelve a pedir datos, el borrador no se pisa.
  const [plan, setPlan] = useState<PlanDay[]>(() => (detail.plan?.days as PlanDay[] | undefined) ?? [])
  const [extra, setExtra] = useState<Exercise[]>(() => (detail.plan?.exercises as Exercise[] | undefined) ?? [])
  const [level, setLevel] = useState<Level>('trained')
  const [gear, setGear] = useState<Gear>('gym')
  const [edited, setEdited] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const exercises = useMemo(() => coachExercises(detail.exercises as Exercise[], extra, []), [detail.exercises, extra])

  const days = plan.map((d) => d.weekday)
  const ready = plan.length > 0 && plan.every((d) => d.items.length > 0)
  const change = (p: PlanDay[]) => { setPlan(p); setEdited(true) }
  const okToReplace = () => !plan.some((d) => d.items.length) || confirm('Esto reemplaza lo que hay en el borrador. ¿Seguir?')

  function toggleDay(d: number) {
    const cur = plan.find((x) => x.weekday === d)
    if (!cur) return change([...plan, ...blankPlan([d]).map((x) => ({ ...x, name: `Día ${plan.length + 1}` }))].sort((a, b) => a.weekday - b.weekday))
    if (cur.items.length && !confirm(`¿Sacar "${cur.name}" con sus ejercicios?`)) return
    change(plan.filter((x) => x !== cur))
  }
  async function copyFrom(from: string) {
    if (!okToReplace()) return
    try {
      const d = await api<AthleteDetail>(`athletes/${from}`)
      if (!d.plan) return
      setExtra([...extra, ...(d.plan.exercises as Exercise[])])
      change(d.plan.days as PlanDay[])
      setMsg('')
    } catch (e) { setMsg(errorText(e)) }
  }
  async function send() {
    setBusy(true)
    setMsg('')
    try {
      await api(`athletes/${athlete.id}/plan`, { method: 'PUT', body: planPayload(plan, exercises) })
      navigate(`/alumnos/${athlete.id}`, { replace: true })
    } catch (e) { setMsg(errorText(e)); setBusy(false) }
  }

  return (
    <section className="space-y-4">
      <Link to={`/alumnos/${athlete.id}`} onClick={(e) => { if (edited && !confirm('Se pierde lo que cambiaste y no mandaste. ¿Salir igual?')) e.preventDefault() }} className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← {athlete.name}</Link>
      <h1 className="title text-3xl">Plan de {athlete.name}</h1>
      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Días</p>
        <div role="group" aria-label="Días" className="flex flex-wrap gap-1.5">{WEEK.map(([d, l]) => <Chip key={d} active={days.includes(d)} onClick={() => toggleDay(d)}>{l}</Chip>)}</div>
      </Card>
      {days.length > 0 && (
        <details className="rounded-2xl bg-surface px-4 ring-1 ring-line" open={!ready || undefined}>
          <summary className="flex min-h-13 cursor-pointer items-center font-medium">Arrancar de una propuesta</summary>
          <div className="space-y-3 pb-4">
            <div role="group" aria-label="Nivel" className="flex flex-wrap gap-1.5">{LEVELS.map(([l, t]) => <Chip key={l} active={level === l} onClick={() => setLevel(l)}>{t}</Chip>)}</div>
            <div role="group" aria-label="Equipo" className="flex flex-wrap gap-1.5">{GEARS.map(([g, t]) => <Chip key={g} active={gear === g} onClick={() => setGear(g)}>{t}</Chip>)}</div>
            <Button className="w-full" disabled={days.length > 6} onClick={() => { if (okToReplace()) change(starterPlan({ gear, level, weekdays: days, priority: [] })) }}>Proponer para {days.length} {days.length === 1 ? 'día' : 'días'}</Button>
          </div>
        </details>
      )}
      {others.length > 0 && (
        <details className="rounded-2xl bg-surface px-4 ring-1 ring-line">
          <summary className="flex min-h-13 cursor-pointer items-center font-medium">Copiar el plan de otro alumno</summary>
          <div className="space-y-2 pb-4">{others.map((o) => <Button key={o.id} className="w-full" onClick={() => void copyFrom(o.id)}>{o.name}</Button>)}</div>
        </details>
      )}
      <DraftPlan plan={plan} exercises={exercises} reps onChange={change} onCreate={(ex) => setExtra((cur) => [...cur, ex])} />
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
      <BottomBar>
        <Button variant="primary" className="w-full" disabled={!ready || busy} onClick={() => void send()}>{busy ? 'Mandando…' : ready ? `Mandar a ${athlete.name}` : 'Falta completar días'}</Button>
      </BottomBar>
    </section>
  )
}
