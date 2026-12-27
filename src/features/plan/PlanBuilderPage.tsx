import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MAX_DAYS } from '../../engine/planBuilder'
import { GOAL_LABEL, goalOfPhase, GOALS, KIND_LABEL, rankSplits, SPLIT_KINDS, splitReasons, SPLITS, type Goal, type Prefs, type Split } from '../../engine/splits'
import { PlanWarning } from '../venta/PlanWarning'
import { Card, LINK_BUTTON } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { SplitInfo, splitLine } from './SplitInfo'
import { usePlanPool } from './usePlanPool'

const DAYS = Array.from({ length: MAX_DAYS }, (_, i) => i + 1)

/** Elegir un plan (D-138): qué buscás, el que se recomienda y por qué, y todos los demás con sus pros y contras. O empezar de cero. */
export function PlanBuilderPage() {
  const data = usePlanPool()
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<string | null>(null)
  if (!data) return null

  // Las respuestas van en la dirección: al volver de ver un plan siguen puestas.
  const asked = params.get('obj') as Goal | null
  const n = Number(params.get('dias'))
  const prefs: Prefs = {
    goal: asked && GOALS.includes(asked) ? asked : goalOfPhase(data.meso?.phase),
    days: DAYS.includes(n) ? n : Math.min(MAX_DAYS, data.current.length || 3),
    level: params.get('nivel') === 'new' ? 'new' : 'trained',
    short: params.get('corto') === '1',
  }
  const set = (over: Partial<Prefs>) => {
    const p = { ...prefs, ...over }
    setParams({ obj: p.goal, dias: String(p.days), nivel: p.level, corto: p.short ? '1' : '0' }, { replace: true })
  }
  const query = `?${new URLSearchParams({ obj: prefs.goal, dias: String(prefs.days), nivel: prefs.level, corto: prefs.short ? '1' : '0' })}`
  const best = rankSplits(prefs)[0]!
  const to = (s: Split) => `/plan/armar/${s.id}${query}`

  return (
    <section className="space-y-4">
      <Link to="/plan" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Plan</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Armar un plan</h1>
        <p className="text-xs text-slate-400">Elegí uno prearmado o empezá de cero. Tu plan no cambia hasta que confirmes.</p>
      </header>

      <PlanWarning />
      <Card className="space-y-3">
        <div className="space-y-2">
          <p className="eyebrow text-slate-400">Qué buscás</p>
          <div role="group" aria-label="Objetivo" className="flex flex-wrap gap-1.5">
            {GOALS.map((g) => <Chip key={g} active={prefs.goal === g} onClick={() => set({ goal: g })}>{GOAL_LABEL[g]}</Chip>)}
          </div>
        </div>
        <div className="space-y-2">
          <p className="eyebrow text-slate-400">Días por semana</p>
          <div role="group" aria-label="Días por semana" className="flex flex-wrap gap-1.5">
            {DAYS.map((d) => <Chip key={d} active={prefs.days === d} onClick={() => set({ days: d })}>{d}</Chip>)}
          </div>
        </div>
        <div className="space-y-2">
          <p className="eyebrow text-slate-400">Cómo venís</p>
          <div role="group" aria-label="Cómo venís" className="flex flex-wrap gap-1.5">
            <Chip active={prefs.level === 'new'} onClick={() => set({ level: 'new' })}>Recién empiezo</Chip>
            <Chip active={prefs.level === 'trained'} onClick={() => set({ level: 'trained' })}>Ya entreno</Chip>
            <Chip active={prefs.short} onClick={() => set({ short: !prefs.short })}>Tengo poco tiempo</Chip>
          </div>
        </div>
      </Card>

      <section aria-label="Recomendado" className="space-y-3 rounded-2xl bg-gradient-to-br from-accent/15 to-surface p-4 ring-1 ring-accent/40">
        <p className="eyebrow text-accent">Recomendado para vos</p>
        <div className="space-y-1">
          <h2 className="title text-2xl">{best.name}</h2>
          <p className="text-sm">{best.summary}</p>
          <p className="text-xs text-slate-400">{splitLine(best)}</p>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm" aria-label="Por qué">
          {splitReasons(best, prefs).map((r) => <li key={r}>{r}</li>)}
        </ul>
        <SplitInfo split={best} />
        <Link to={to(best)} className="flex min-h-13 items-center justify-center rounded-2xl bg-accent-solid px-4 font-bold text-on-accent">Ver los ejercicios</Link>
      </section>

      <Link to="/plan/armar/cero" className={`${LINK_BUTTON} w-full`}>Empezar de cero</Link>

      <h2 className="title text-2xl">Todos los planes</h2>
      <p className="-mt-2 text-xs text-slate-400">El 2× es cuántos días por semana trabaja directo cada zona. Con las mismas series semanales la diferencia entre planes es chica: el mejor es el que podés sostener.</p>
      {SPLIT_KINDS.map((k) => (
        <section key={k} aria-label={KIND_LABEL[k]} className="space-y-2">
          <h3 className="eyebrow text-slate-400">{KIND_LABEL[k]}</h3>
          <ul className="space-y-2">
            {SPLITS.filter((s) => s.kind === k).map((s) => (
              <li key={s.id} className="rounded-2xl bg-surface ring-1 ring-line">
                <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center gap-3 p-3.5 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-xs text-slate-400">{splitLine(s)}</span>
                    {s.templates.length > prefs.days && <span className="block text-xs text-amber-300">Pide más días de los que elegiste</span>}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">{open === s.id ? '−' : '+'}</span>
                </button>
                {open === s.id && (
                  <div className="space-y-3 px-3.5 pb-3.5">
                    <p className="text-sm">{s.summary}</p>
                    <SplitInfo split={s} />
                    <Link to={to(s)} className={`${LINK_BUTTON} w-full`}>Ver los ejercicios</Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
