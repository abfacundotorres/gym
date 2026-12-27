import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { getSettings } from '../../data/backup'
import { getDB } from '../../data/db'
import { useExerciseMap, useSettings } from '../../data/hooks'
import { dismissReviewAction, setPlanItemOptional, setPlanItemSets } from '../../data/planRepo'
import { saveNutrition } from '../../data/settingsRepo'
import { formatDDMM, toISODate, weekStart } from '../../engine/dates'
import { ADVICE_TEXT, adherence, advise, readChanges } from '../../engine/progress'
import { reviewKey, weeklyActions, type ReviewAction } from '../../engine/weeklyReview'
import { Button, Card } from '../../ui/Button'
import { VENTA } from '../../venta/config'

/** Revisión de la semana (D-122): hasta 3 cambios concretos con un toque para aplicarlos o ignorarlos, o la decisión de no tocar nada. */
export function WeeklyReviewPage() {
  const today = toISODate(new Date())
  const exercises = useExerciseMap()
  const settings = useSettings()
  const data = useLiveQuery(async () => {
    const db = getDB()
    const week = weekStart(today)
    const meta = await db.meta.toArray()
    return {
      sessions: await db.sessions.toArray(),
      planDays: await db.planDays.orderBy('weekday').toArray(),
      phase: (await db.mesocycles.where('status').equals('active').first())?.phase,
      bodyweights: await db.bodyweights.toArray(),
      nutrition: (await getSettings(db)).nutrition,
      dismissed: new Set(meta.map((m) => m.key).filter((k) => k.startsWith(`review:${week}:`))),
    }
  })
  if (!data || !exercises) return null
  const db = getDB()
  const name = (id: string) => (exercises.get(id)?.name ?? id).replace(/\s*\(.*\)\s*$/, '')
  const prefix = `review:${weekStart(today)}:`
  const actions = weeklyActions({ ...data, phase: VENTA ? undefined : data.phase, exercises, dismissed: new Set([...data.dismissed].map((k) => k.slice(prefix.length))) })

  const finished = data.sessions.filter((s) => s.status === 'finished')
  const thisWeek = finished.filter((s) => s.date >= weekStart(today) && !s.deload).length
  const planned = [...new Set(data.planDays.flatMap((d) => d.items.map((i) => i.exerciseId)))]
  const changes = readChanges(planned.flatMap((id) => { const e = exercises.get(id); return e && e.unit !== 'minutes' && !e.cardio ? [e] : [] }), finished, settings.kgPerBrick, today)
  const reading = ADVICE_TEXT[advise(changes, adherence(finished, data.planDays.length, today))]

  const text = (a: ReviewAction) =>
    a.kind === 'make_optional' ? `${name(a.exerciseId)} en ${a.dayName}: lo salteás seguido. Pasarlo a opcional (va al final y no cuenta como obligatorio).`
      : a.kind === 'trim_sets' ? `${a.dayName} está muy cargado: bajá ${name(a.exerciseId)} de ${a.from} a ${a.to} series.`
        : `Tu peso no va al ritmo de la fase: ${a.delta > 0 ? 'sumá' : 'restá'} ~${Math.abs(a.delta)} kcal por día${a.next != null ? ` (de ${a.next - a.delta} a ${a.next})` : ''}.`
  const apply = async (a: ReviewAction) => {
    if (a.kind === 'make_optional') await setPlanItemOptional(db, a.planDayId, a.exerciseId, true)
    else if (a.kind === 'trim_sets') await setPlanItemSets(db, a.planDayId, a.exerciseId, a.to)
    else if (a.next != null) await saveNutrition(db, a.next, today)
    await dismissReviewAction(db, reviewKey(today, a.key))
  }

  return (
    <section className="space-y-4">
      <Link to="/plan" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Plan</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Revisión de la semana</h1>
        <p className="text-xs text-slate-400">Semana del {formatDDMM(weekStart(today))}. Cambios concretos que podés aplicar con un toque; nada se aplica solo.</p>
      </header>

      <Card className="space-y-1.5">
        <p className="text-sm text-slate-300">Esta semana: {thisWeek} {thisWeek === 1 ? 'sesión' : 'sesiones'} de {data.planDays.length} del plan.</p>
        <p role="note" className="rounded-xl bg-raised p-2.5 text-sm text-slate-200">{reading}</p>
        <Link to="/progreso" className="inline-flex min-h-11 items-center text-sm text-accent">Ver el progreso →</Link>
      </Card>

      {actions.length === 0 ? (
        <p role="status" className="rounded-2xl bg-surface p-4 text-sm text-slate-300">Esta semana no hace falta tocar nada: seguí con el plan como está.</p>
      ) : (
        <ol className="space-y-3" aria-label="Cambios sugeridos">
          {actions.map((a) => (
            <li key={a.key}>
              <Card className="space-y-2.5">
                <p className="text-sm">{text(a)}</p>
                {a.kind === 'kcal' && a.next == null && <p className="text-xs text-slate-400">Anotá tus calorías de hoy en Peso para poder aplicarlo desde acá.</p>}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="primary" disabled={a.kind === 'kcal' && a.next == null} onClick={() => void apply(a)}>Aplicar</Button>
                  <Button onClick={() => void dismissReviewAction(db, reviewKey(today, a.key))}>Ignorar esta semana</Button>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
