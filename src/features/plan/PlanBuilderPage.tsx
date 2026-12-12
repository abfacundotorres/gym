import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getSettings } from '../../data/backup'
import { getDB } from '../../data/db'
import { useExerciseMap } from '../../data/hooks'
import { replacePlan } from '../../data/planRepo'
import { dayFatigue, FATIGUE_BUDGET } from '../../engine/fatigue'
import { buildPlan, MAX_DAYS, MAX_PRIORITY } from '../../engine/planBuilder'
import { MUSCLE_LABELS, type Muscle } from '../../engine/types'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

const WEEK: [number, string][] = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']]
const WEEKDAY_NAME = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const PRIORITY: Muscle[] = ['chest', 'lats', 'upper_back', 'delt_side', 'biceps', 'triceps', 'quads', 'hamstrings', 'calves']

/** Asistente de plan (D-118): elegís días y prioridades y arma un plan que reemplaza el actual, con tu confirmación. */
export function PlanBuilderPage() {
  const db = getDB()
  const nav = useNavigate()
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => ({
    sessions: await db.sessions.toArray(),
    settings: await getSettings(db),
    current: await db.planDays.orderBy('weekday').toArray(),
  }))
  const [days, setDays] = useState<number[]>([1, 3, 5])
  const [priority, setPriority] = useState<Muscle[]>([])
  const [msg, setMsg] = useState('')

  const usage = useMemo(() => {
    const u = new Map<string, number>()
    for (const s of data?.sessions ?? []) for (const it of s.items) if (it.sets.length) u.set(it.exerciseId, (u.get(it.exerciseId) ?? 0) + 1)
    return u
  }, [data])
  const plan = useMemo(
    () => (data && exercises ? buildPlan({ weekdays: days, priority, exercises: [...exercises.values()], usage, volumeTarget: data.settings.volumeTarget }) : []),
    [data, exercises, days, priority, usage],
  )
  if (!data || !exercises) return null

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : cur.length >= MAX_DAYS ? cur : [...cur, d]))
  const togglePriority = (m: Muscle) => setPriority((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : cur.length >= MAX_PRIORITY ? cur : [...cur, m]))
  const name = (id: string) => (exercises.get(id)?.name ?? id).replace(/\s*\(.*\)\s*$/, '')

  async function apply() {
    if (!confirm(`Esto reemplaza tu plan actual (${data!.current.length} días) por este. El historial no se borra y los ejercicios que no entren siguen en el catálogo. ¿Seguro?`)) return
    const ok = await replacePlan(db, plan)
    if (!ok) { setMsg('Hay una sesión en curso: terminala o descartala antes de cambiar el plan.'); return }
    nav('/plan')
  }

  return (
    <section className="space-y-4">
      <Link to="/plan" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Plan</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Armar un plan</h1>
        <p className="text-xs text-slate-400">Un reparto clásico según los días que elijas, con tus ejercicios más usados. Es un punto de partida: después lo editás. No cambia nada hasta que lo uses.</p>
      </header>

      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Días de entrenamiento (hasta {MAX_DAYS})</p>
        <div role="group" aria-label="Días" className="flex flex-wrap gap-1.5">
          {WEEK.map(([d, label]) => <Chip key={d} active={days.includes(d)} onClick={() => toggleDay(d)}>{label}</Chip>)}
        </div>
      </Card>
      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Qué querés priorizar (hasta {MAX_PRIORITY}, opcional)</p>
        <div role="group" aria-label="Prioridad" className="flex flex-wrap gap-1.5">
          {PRIORITY.map((m) => <Chip key={m} active={priority.includes(m)} onClick={() => togglePriority(m)}>{MUSCLE_LABELS[m]}</Chip>)}
        </div>
      </Card>

      {plan.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-sm text-slate-400">Elegí al menos un día.</p>
      ) : (
        <ol className="space-y-3" aria-label="Plan propuesto">
          {plan.map((d) => {
            const f = dayFatigue({ ...d, id: 'x' }, exercises)
            return (
              <li key={d.weekday}>
                <Card className="space-y-2">
                  <p className="flex items-baseline justify-between">
                    <span className="title text-xl">{d.name}</span>
                    <span className="eyebrow text-slate-400">{WEEKDAY_NAME[d.weekday]}</span>
                  </p>
                  <ul className="space-y-1 text-sm">
                    {d.items.map((i) => (
                      <li key={i.exerciseId} className="flex justify-between gap-3">
                        <span className="min-w-0 flex-1 truncate">{name(i.exerciseId)}</span>
                        <span className="digits text-slate-300">{i.sets} series</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-slate-400">Desgaste del día: {f.total} de {FATIGUE_BUDGET}.</p>
                </Card>
              </li>
            )
          })}
        </ol>
      )}
      {msg && <p role="status" className="text-sm text-red-300">{msg}</p>}
      <Button variant="primary" className="w-full" disabled={plan.length === 0} onClick={() => void apply()}>Usar este plan</Button>
    </section>
  )
}
