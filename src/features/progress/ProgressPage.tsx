import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { getDB } from '../../data/db'
import { useExerciseMap, useSettings } from '../../data/hooks'
import { keyExerciseIds } from '../../engine/blockGoals'
import { toISODate } from '../../engine/dates'
import { num } from '../../engine/format'
import { exposuresOf } from '../../engine/history'
import { adherence, advise, e1rmPoints, projectE1rm, readChanges, READ_WEEKS, PROJ_HORIZON, type Advice } from '../../engine/progress'
import { Card } from '../../ui/Button'

const ADVICE: Record<Advice, string> = {
  low_adherence: 'Fuiste a menos del 70 % de las sesiones del plan. Antes de sumar volumen, ganá constancia: la frecuencia pesa más que cualquier ajuste fino.',
  worse_many: 'Varios ejercicios bajaron. Revisá sueño, comida y el cansancio acumulado; si venís cargando fuerte, un deload suele recuperar el nivel.',
  all_better: 'Todo lo medible mejoró o quedó parejo: seguí con el plan sin cambios grandes.',
  mixed: 'Resultado mixto: nada preocupante. Fijate en los ejercicios que bajaron antes de tocar el resto.',
  few_data: 'Todavía hay pocos datos comparables para sacar una conclusión.',
}
const r1 = (x: number) => num(Math.round(x * 10) / 10)

/** Lectura del progreso (D-120): proyección del e1RM de los ejercicios clave y comparación de las últimas 4 semanas con las 4 anteriores. */
export function ProgressPage() {
  const today = toISODate(new Date())
  const settings = useSettings()
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => {
    const db = getDB()
    return { sessions: await db.sessions.where('status').equals('finished').toArray(), planDays: await db.planDays.toArray() }
  })
  if (!data || !exercises) return null
  const { sessions, planDays } = data
  const name = (id: string) => (exercises.get(id)?.name ?? id).replace(/\s*\(.*\)\s*$/, '')

  const ids = keyExerciseIds(planDays.flatMap((d) => d.items.map((i) => i.exerciseId)), exercises, (id) => exposuresOf(sessions, id).length)
  const proj = ids.flatMap((id) => {
    const ex = exercises.get(id)!
    const p = projectE1rm(e1rmPoints(ex, sessions, settings.kgPerBrick), today)
    return p ? [{ ex, p }] : []
  })
  const planned = [...new Set(planDays.flatMap((d) => d.items.map((i) => i.exerciseId)))]
  const changes = readChanges(planned.flatMap((id) => { const e = exercises.get(id); return e && e.unit !== 'minutes' && !e.cardio ? [e] : [] }), sessions, settings.kgPerBrick, today)
  const adh = adherence(sessions, planDays.length, today)
  const advice = advise(changes, adh)

  return (
    <section className="space-y-4">
      <Link to="/plan" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Plan</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Progreso</h1>
        <p className="text-xs text-slate-400">Descriptivo: lo que muestran tus datos y una lectura en palabras. Son pautas generales con criterio mío, no una promesa.</p>
      </header>

      <Card className="space-y-2" >
        <h2 className="font-semibold">Últimas {READ_WEEKS} semanas</h2>
        <p className="text-sm text-slate-300">
          Sesiones: {adh.done} de {adh.planned} del plan{adh.planned > 0 ? ` (${Math.round((adh.done / adh.planned) * 100)} %)` : ''}.
        </p>
        {changes.length > 0 ? (
          <ul className="space-y-1 text-sm" aria-label="Cambios por ejercicio">
            {changes.map((c) => (
              <li key={c.exerciseId} className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate">{name(c.exerciseId)}</span>
                <span className={`digits text-xs ${c.change === 'better' ? 'text-accent' : c.change === 'worse' ? 'text-amber-300' : 'text-slate-400'}`}>
                  {r1(c.before)} → {r1(c.after)} kg · {c.change === 'better' ? 'mejoró' : c.change === 'worse' ? 'bajó' : 'parejo'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">Para comparar hacen falta al menos 2 sesiones de cada ejercicio en las últimas {READ_WEEKS} semanas y en las {READ_WEEKS} anteriores.</p>
        )}
        <p role="note" className="rounded-xl bg-raised p-2.5 text-sm text-slate-200">{ADVICE[advice]}</p>
        <p className="text-xs text-slate-400">Se compara el mejor e1RM estimado (Epley, kg comparables) de cada ventana. Un cambio de menos de 1 % se toma como parejo.</p>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-semibold">Hacia dónde vas</h2>
        {proj.length > 0 ? (
          <ul className="space-y-2 text-sm" aria-label="Proyección">
            {proj.map(({ ex, p }) => (
              <li key={ex.id}>
                <p className="font-medium">{name(ex.id)}</p>
                <p className="text-xs text-slate-300">
                  {p.trend === 'flat'
                    ? `Parejo en ~${r1(p.current)} kg de e1RM (últimas ${p.weeks} semanas con datos).`
                    : `${p.trend === 'rising' ? 'Subís' : 'Bajás'} ~${r1(Math.abs(p.slope))} kg por semana: de ${r1(p.current)} kg hoy a ~${r1(p.projected)} kg en ${PROJ_HORIZON} semanas si sigue así.`}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">Hacen falta 4 semanas con datos de tus compuestos principales para proyectar.</p>
        )}
        <p className="text-xs text-slate-400">Una recta sobre tu mejor e1RM semanal, 4 semanas hacia adelante y con tope de +6 %. El progreso real se frena con el tiempo: tomalo como orden de magnitud, no como meta.</p>
      </Card>
    </section>
  )
}
