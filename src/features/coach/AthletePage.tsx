import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, errorText } from '../../coach/api'
import type { AthleteDetail, CodeResponse } from '../../coach/protocol'
import { trends, weeklySessions } from '../../engine/coachView'
import { formatDDMM, toISODate } from '../../engine/dates'
import { FACTOR_LABEL } from '../../engine/factors'
import { num } from '../../engine/format'
import { UNIT_SHORT } from '../../engine/load'
import type { Exercise, Session, SessionItem } from '../../engine/types'
import { Button, Card } from '../../ui/Button'
import { InviteCard } from './InviteCard'
import { useRemote } from './useRemote'

const SHOWN = 10

function sets(item: SessionItem, ex: Exercise | undefined): string {
  if (item.skipped) return 'salteado'
  const w = item.sets.filter((s) => s.type === 'W')
  if (!w.length) return 'sin series'
  return w.map((s) => (s.minutes != null ? `${num(s.minutes)} min` : `${s.weight == null ? '—' : num(s.weight)}×${s.reps ?? '—'}${s.rir != null ? ` (RIR ${s.rir})` : ''}`)).join(' · ') + (ex && ex.unit !== 'minutes' ? ` ${UNIT_SHORT[ex.unit]}` : '')
}

function SessionCard({ s, exercises, planName }: { s: Session; exercises: Map<string, Exercise>; planName: string }) {
  const pains = s.items.filter((i) => i.pain)
  const state = [s.readiness ? `sueño ${s.readiness.sleep}/5, energía ${s.readiness.energy}/5` : '', ...(s.factors ?? []).map((f) => FACTOR_LABEL[f].toLowerCase())].filter(Boolean).join(', ')
  return (
    <li>
      <details className="rounded-2xl bg-surface px-4 ring-1 ring-line">
        <summary className="flex min-h-13 cursor-pointer items-center justify-between gap-2"><span><span className="digits font-semibold">{formatDDMM(s.date)}</span> <span className="text-sm text-slate-400">{planName}</span></span>{pains.length > 0 && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-300">{pains.some((p) => p.pain === 'dolor') ? 'dolor' : 'molestia'}</span>}</summary>
        <div className="space-y-2 pb-4 text-sm">
          {state && <p className="text-slate-400">Llegó con: {state}</p>}
          <ul className="space-y-2">
            {s.items.map((i, n) => (
              <li key={n}>
                <p className="font-medium">{exercises.get(i.exerciseId)?.name ?? i.exerciseId}{i.pain && <span className="text-amber-300"> · {i.pain}</span>}</p>
                <p className="digits text-slate-300">{sets(i, exercises.get(i.exerciseId))}</p>
                {i.note && <p className="text-slate-400">“{i.note}”</p>}
              </li>
            ))}
          </ul>
          {s.note && <p className="text-slate-300">Nota: “{s.note}”</p>}
        </div>
      </details>
    </li>
  )
}

/** Un alumno: qué hizo, cómo viene y su plan (C-02). */
export function AthletePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, error, reload } = useRemote<AthleteDetail>(`athletes/${id}`)
  const [invite, setInvite] = useState<CodeResponse | null>(null)
  const [msg, setMsg] = useState('')
  const [shown, setShown] = useState(SHOWN)
  const back = <Link to="/alumnos" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Alumnos</Link>
  if (!data) return <section className="space-y-4">{back}{error ? <><p role="alert" className="text-sm text-red-300">{error}</p><Button className="w-full" onClick={reload}>Reintentar</Button></> : <p className="text-sm text-slate-400">Cargando…</p>}</section>

  const { athlete: a, plan } = data
  const sessions = data.sessions as Session[]
  const list = [...(plan?.exercises ?? []), ...data.exercises] as Exercise[]
  const exercises = new Map(list.map((e) => [e.id, e]))
  const weeks = weeklySessions(sessions, toISODate(new Date()))
  const target = plan?.days.length
  const ups = trends(sessions, [...exercises.values()], plan ? plan.days.flatMap((d) => d.items.map((i) => i.exerciseId)) : sessions.flatMap((s) => s.exerciseIds))

  async function newCode() {
    if (a.connected && !confirm(`${a.name} ya está conectado. Al usar el código nuevo se desconecta el celular anterior. ¿Generar igual?`)) return
    try { setInvite(await api<CodeResponse>(`athletes/${id}/code`, { method: 'POST' })); setMsg('') } catch (e) { setMsg(errorText(e)) }
  }
  async function remove() {
    if (!confirm(`¿Sacar a ${a.name}? Se borran del servidor su plan y sus sesiones, y no se puede deshacer. En su celular no se borra nada.`)) return
    try { await api(`athletes/${id}`, { method: 'DELETE' }); navigate('/alumnos', { replace: true }) } catch (e) { setMsg(errorText(e)) }
  }

  return (
    <section className="space-y-4">
      {back}
      <h1 className="title text-3xl">{a.name}</h1>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {invite && <InviteCard key={invite.code} name={a.name} invite={invite} />}

      <Card className="space-y-3">
        <div className="flex items-baseline justify-between"><h2 className="font-semibold">Plan</h2><span className="text-sm text-slate-400">{!plan ? 'sin plan' : a.planApplied >= a.planVersion ? 'lo está usando' : 'enviado, sin usar'}</span></div>
        {plan && <p className="text-sm text-slate-400">{plan.days.map((d) => d.name).join(' · ')}</p>}
        <Link to={`/alumnos/${id}/plan`} className="flex min-h-13 items-center justify-center rounded-2xl bg-accent-solid px-4 font-bold text-on-accent">{plan ? 'Cambiar plan' : 'Armar plan'}</Link>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">Sesiones por semana</h2>
        <ul className="grid grid-cols-4 gap-2 text-center">
          {weeks.map((w) => <li key={w.monday}><span className="digits block text-xl">{w.n}{target ? <span className="text-sm text-slate-400">/{target}</span> : null}</span><span className="text-xs text-slate-400">{formatDDMM(w.monday)}</span></li>)}
        </ul>
      </Card>

      {ups.length > 0 && (
        <Card className="space-y-2">
          <h2 className="font-semibold">Cómo viene</h2>
          <ul className="space-y-1 text-sm">
            {ups.map((t) => <li key={t.exercise.id} className="flex justify-between gap-3"><span className="min-w-0 flex-1 truncate">{t.exercise.name}</span><span className="digits">{t.pct > 0 ? '+' : ''}{num(t.pct)} %</span></li>)}
          </ul>
          <p className="text-xs text-slate-400">Fuerza estimada (e1RM): primera vez con dato contra la última.</p>
        </Card>
      )}

      <div className="space-y-2">
        <h2 className="eyebrow text-slate-400">Sesiones</h2>
        {sessions.length === 0 && <p className="text-sm text-slate-400">Todavía no hay ninguna.</p>}
        <ul className="space-y-2" aria-label="Sesiones">
          {sessions.slice(0, shown).map((s) => <SessionCard key={s.id} s={s} exercises={exercises} planName={s.extra ? 'Extra' : plan?.days.find((d) => d.id === s.planDayId)?.name ?? ''} />)}
        </ul>
        {sessions.length > shown && <Button className="w-full" onClick={() => setShown(shown + SHOWN)}>Ver más</Button>}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => void newCode()}>Código nuevo</Button>
        <Button variant="danger" onClick={() => void remove()}>Sacar alumno</Button>
      </div>
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
    </section>
  )
}
