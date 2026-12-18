import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router'
import { getDB } from '../../data/db'
import { useSettings } from '../../data/hooks'
import { formatDDMM } from '../../engine/dates'
import { exposuresOf } from '../../engine/history'
import { trendOf, type Trend } from '../../engine/stagnation'
import { effectiveSets } from '../../engine/volume'
import { Chip } from '../../ui/Stepper'

export const TREND_LABEL: Record<Trend, string | null> = {
  progressing: null,
  insufficient: null,
  stagnant: 'estancado',
  regressing: 'en baja',
  maintaining: 'manteniendo',
}

/** Estancado o en baja: ámbar. Manteniendo (solo en cut): neutro, no es una alarma. */
export const trendBadgeClass = (t: Trend) => (t === 'maintaining' ? 'bg-slate-500/15 text-slate-300' : 'bg-amber-500/15 text-amber-300')

export function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('ver') === 'ejercicios' ? 'ejercicios' : 'fechas'
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="title text-3xl">Historial</h1>
        <Link to="/resumen" className="flex min-h-11 items-center pl-2 text-sm text-slate-300">Resumen →</Link>
      </div>
      <div className="flex gap-2" role="tablist">
        <Chip active={tab === 'fechas'} onClick={() => setParams({}, { replace: true })}>Por fecha</Chip>
        <Chip active={tab === 'ejercicios'} onClick={() => setParams({ ver: 'ejercicios' }, { replace: true })}>Por ejercicio</Chip>
      </div>
      {tab === 'fechas' ? <ByDate /> : <ByExercise />}
    </section>
  )
}

function ByDate() {
  const data = useLiveQuery(async () => {
    const db = getDB()
    const [sessions, plans] = await Promise.all([db.sessions.orderBy('date').reverse().toArray(), db.planDays.toArray()])
    return { sessions, plans: new Map(plans.map((p) => [p.id, p.name])) }
  })
  if (!data) return null
  if (!data.sessions.length) return <p className="rounded-2xl bg-surface p-4 text-sm text-slate-400">Todavía no hay sesiones. Cuando termines la primera, aparece acá.</p>
  return (
    <ol className="space-y-2">
      {data.sessions.map((s) => {
        const sets = s.items.reduce((a, it) => a + effectiveSets(it), 0)
        const lowConf = s.items.some((i) => i.confidence === 'baja')
        return (
          <li key={s.id}>
            <Link to={s.status === 'finished' ? `/sesion/${s.id}/resumen` : `/sesion/${s.id}`} className="flex items-center gap-3 rounded-2xl bg-surface p-3 active:bg-raised">
              <span className="digits w-16 shrink-0 rounded-xl bg-raised py-2.5 text-center text-xl">{formatDDMM(s.date)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{s.extra ? 'Sesión extra' : (data.plans.get(s.planDayId) ?? s.planDayId)}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                  <span className="tabular-nums">{String(sets).replace('.', ',')} series</span>
                  {s.status === 'in_progress' && <span className="rounded bg-accent/15 px-1.5 py-0.5 font-semibold text-accent">en curso</span>}
                  {lowConf && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">datos parciales</span>}
                </span>
              </span>
              <span aria-hidden="true" className="text-slate-500">›</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function ByExercise() {
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const db = getDB()
    const [exercises, sessions, meso] = await Promise.all([db.exercises.toArray(), db.sessions.toArray(), db.mesocycles.where('status').equals('active').first()])
    return { exercises, sessions, phase: meso?.phase }
  })
  if (!data) return null
  // Familias ordenadas por uso más reciente; dentro, variantes también.
  const lastDate = new Map(data.exercises.map((e) => [e.id, exposuresOf(data.sessions, e.id).at(-1)?.date ?? '']))
  const byRecent = (a: { id: string }, b: { id: string }) => (lastDate.get(b.id)! > lastDate.get(a.id)! ? 1 : lastDate.get(b.id)! < lastDate.get(a.id)! ? -1 : 0)
  const families = new Map<string, typeof data.exercises>()
  for (const e of data.exercises.filter((e) => !e.archived).sort(byRecent)) families.set(e.family, [...(families.get(e.family) ?? []), e])
  return (
    <div className="space-y-5">
      {[...families.entries()].map(([fam, exs]) => (
        <div key={fam}>
          <h2 className="eyebrow mb-1.5 px-1 text-slate-500">{fam.replace(/_/g, ' ')}</h2>
          <ul className="space-y-1">
            {exs.map((e) => {
              const h = exposuresOf(data.sessions, e.id)
              const tr = trendOf(e, h, settings.kgPerBrick, data.phase).trend
              const trend = TREND_LABEL[tr]
              return (
                <li key={e.id}>
                  <Link to={`/historial/ej/${e.id}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface px-3.5 py-2.5 active:bg-raised">
                    <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                    {trend && <span className={`rounded px-1.5 py-0.5 text-[11px] ${trendBadgeClass(tr)}`}>{trend}</span>}
                    <span className="text-xs tabular-nums text-slate-400">{h.length ? formatDDMM(h.at(-1)!.date) : 'sin datos'}</span>
                    <span aria-hidden="true" className="text-slate-500">›</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
