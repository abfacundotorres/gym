import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { getDB } from '../../data/db'
import { useExerciseMap } from '../../data/hooks'
import { createVariant } from '../../data/exerciseRepo'
import { createFirstMesocycle, removePlanDay, renamePlanDay, deloadThisWeek, moveExerciseInDay, postponeDeloadThisWeek, removeExerciseFromDay, saveMesocycle, setPlanAlt, setPlanItemOptional, setPlanItemSets } from '../../data/planRepo'
import { formatDDMM, toISODate, weekStart } from '../../engine/dates'
import { MAX_SESSION_SETS, distributionIssues } from '../../engine/distribution'
import { FATIGUE_BUDGET, fatigueIssues } from '../../engine/fatigue'
import { num } from '../../engine/format'
import { planChanges } from '../../engine/nextBlock'
import { deloadStart, mesocycleEnd, mesocycleWeek, pausedWeeks } from '../../engine/periodization'
import { PHASE_HINT, PHASE_LABEL } from '../../engine/phase'
import { variantLabel } from '../../engine/variants'
import { MUSCLE_LABELS } from '../../engine/types'
import type { Exercise, Mesocycle, PlanDay, PlanItem, Unit } from '../../engine/types'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { Chip, Stepper } from '../../ui/Stepper'
import { ZonePlanSection } from '../zones/ZonePlanSection'
import { AddExercisePanel } from './AddExercisePanel'
import { BlockGoals } from './BlockGoals'
import { WEEKDAY_NAME } from './options'
import { PhasePicker } from './PhasePicker'
import { VENTA } from '../../venta/config'

export function PlanPage() {
  const db = getDB()
  const today = toISODate(new Date())
  const exercises = useExerciseMap()
  const data = useLiveQuery(async () => ({
    planDays: await db.planDays.orderBy('weekday').toArray(),
    meso: await db.mesocycles.where('status').equals('active').first(),
    sessions: await db.sessions.toArray(),
  }))
  const [editing, setEditing] = useState(false)
  const [organizing, setOrganizing] = useState(false)
  if (!data || !exercises) return null
  const { meso } = data
  const paused = meso ? pausedWeeks(meso, data.sessions, today) : []
  const week = meso ? mesocycleWeek(meso, today, paused) : null
  const issues = distributionIssues(data.planDays, exercises)
  const tired = fatigueIssues(data.planDays, exercises, data.sessions)
  const exName = (id: string) => (exercises.get(id)?.name ?? id).replace(/\s*\(.*\)\s*$/, '')

  return (
    <section className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="title text-3xl">Plan</h1>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <Link to="/progreso" className="flex min-h-11 items-center px-2 text-sm text-slate-300">Progreso →</Link>
          <Link to="/resumen" className="flex min-h-11 items-center px-2 text-sm text-slate-300">Resumen →</Link>
          <Link to="/peso" className="flex min-h-11 items-center px-2 text-sm text-slate-300">Peso →</Link>
          <Link to="/ejercicios" className="flex min-h-11 items-center pl-2 text-sm text-slate-300">Ejercicios →</Link>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="eyebrow text-slate-400">Mesociclo</h2>
        {!meso ? (
          <Button variant="primary" className="w-full" onClick={() => void createFirstMesocycle(db, today)}>Empezar un mesociclo esta semana</Button>
        ) : editing ? (
          <MesoForm meso={meso} onDone={() => setEditing(false)} />
        ) : (
          <Card className="space-y-3">
            <div className="flex items-baseline justify-between">
              <p className="digits text-3xl">{week ? `Semana ${week.week} de ${week.total}` : today < meso.startDate ? 'Todavía no empezó' : 'Terminado'}</p>
              <div className="flex items-center gap-1.5">
                {meso.phase && <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">{PHASE_LABEL[meso.phase]}</span>}
                {week?.isDeload && <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300">deload</span>}
              </div>
            </div>
            {meso.phase && <p className="text-xs text-slate-400">{PHASE_HINT[meso.phase]}</p>}
            <p className="text-sm text-slate-400">
              Desde el {formatDDMM(meso.startDate)} · {meso.deloadFrom ? 'deload adelantado' : `${meso.accumulationWeeks} de acumulación + ${meso.deloadWeeks} de deload`}
              <br />
              {week && !week.isDeload ? `Próximo deload: semana del ${formatDDMM(deloadStart(meso, paused))}` : `Termina el ${formatDDMM(mesocycleEnd(meso, paused))}`}
            </p>
            {paused.length > 0 && (
              <p className="text-xs text-slate-400">
                {paused.length === 1 ? 'Pasó 1 semana' : `Pasaron ${paused.length} semanas`} sin entrenar: el mesociclo se corrió ({paused.map((p) => formatDDMM(p)).join(', ')}).
              </p>
            )}
            {meso.notes && <p className="text-xs text-slate-400">{meso.notes}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => setEditing(true)}>Editar</Button>
              <Link to="/plan/revision" className={LINK_BUTTON}>Revisión</Link>
            </div>
            <Link to="/plan/siguiente" className={`${LINK_BUTTON} w-full`}>
              {meso.nextPlan ? `Bloque siguiente · ${planChanges(data.planDays, meso.nextPlan).length} cambios` : 'Preparar el bloque siguiente'}
            </Link>
            {week?.isDeload && (
              <Button variant="ghost" className="w-full text-sm" onClick={() => void postponeDeloadThisWeek(db, meso, today)}>
                Esta semana es normal (el deload pasa a la semana que viene)
              </Button>
            )}
            {week && !week.isDeload && (
              <Button variant="ghost" className="w-full text-sm" onClick={() => confirm('¿Pasar esta semana a deload? El mesociclo termina al final del deload.') && void deloadThisWeek(db, meso, today)}>
                Hacer deload esta semana
              </Button>
            )}
          </Card>
        )}
        {meso && week && !week.isDeload && !editing && <BlockGoals meso={meso} week={week.week} planDays={data.planDays} />}
      </div>

      <ZonePlanSection planDays={data.planDays} exercises={exercises} />

      <Link to="/semana" className={`${LINK_BUTTON} w-full`}>Revisión de la semana</Link>
      <Link to="/plan/armar" className={`${LINK_BUTTON} w-full`}>Armar un plan nuevo</Link>
      {!VENTA && <Link to="/comida" className={`${LINK_BUTTON} w-full`}>Comida y macros</Link>}

      {issues.length + tired.length > 0 && (
        <div role="note" aria-label="Reparto del plan" className="space-y-1 rounded-2xl bg-surface p-3 text-xs text-slate-400">
          <p className="eyebrow text-slate-400">Reparto de la semana</p>
          {issues.map((i) => (
            <p key={i.kind === 'low_frequency' ? `f-${i.muscle}` : `h-${i.muscle}-${i.dayId}`}>
              {i.kind === 'low_frequency'
                ? `${MUSCLE_LABELS[i.muscle]}: ${num(i.weekly)} series en un solo día. Repartirlas en 2 días suele rendir más.`
                : `${MUSCLE_LABELS[i.muscle]} en ${i.dayName}: ${num(i.sets)} series en un día. Pasadas las ${MAX_SESSION_SETS}, cada serie rinde menos y cansa más.`}
            </p>
          ))}
          {tired.map((t) => (
            <p key={t.kind === 'over_budget' ? `o-${t.dayId}` : `s-${t.dayId}-${t.exerciseId}`}>
              {t.kind === 'over_budget'
                ? `${t.dayName}: día muy cargado (${t.total} puntos de fatiga, más de ${FATIGUE_BUDGET}). Se llega cansado a lo último: probá sacar una serie de ${exName(t.trimExerciseId)} o pasarlo a opcional.`
                : `${exName(t.exerciseId)} en ${t.dayName}: lo salteaste o quedó sin series ${t.skipped} de las últimas ${t.of} veces. Pasarlo a opcional o sacarlo.`}
            </p>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <h2 className="eyebrow text-slate-400">Ejercicios del plan</h2>
        <Chip active={organizing} onClick={() => setOrganizing(!organizing)}>{organizing ? 'Listo' : 'Editar ejercicios'}</Chip>
      </div>
      {organizing && (
        <p className="-mt-4 text-xs text-slate-400">
          Sumá, sacá o reordená. Sacar un ejercicio del plan no borra su historial. No toques el plan en medio de una sesión: las series planificadas se calculan con el plan de hoy.
          {meso?.nextPlan ? ' La plantilla del bloque siguiente no cambia con esto: ahí te marca las diferencias.' : ''}
        </p>
      )}

      {data.planDays.map((d) => (
        <div key={d.id} className="space-y-2">
          <DayHeader key={d.name} day={d} organizing={organizing} only={data.planDays.length === 1} />
          <ul className="space-y-2">
            {d.items.map((it, i) => (
              <PlanItemRow key={it.exerciseId} dayId={d.id} item={it} exercises={exercises} organizing={organizing} first={i === 0} last={i === d.items.length - 1} only={d.items.length === 1} dayName={d.name} />
            ))}
          </ul>
          {organizing && <AddExercisePanel day={d} exercises={exercises} />}
        </div>
      ))}
      {data.planDays.length < 7 && <Link to="/plan/dia" className={`${LINK_BUTTON} w-full`}>+ Agregar un día</Link>}
    </section>
  )
}

/** Nombre del día; al editar, se puede cambiar o quitar el día entero (D-137). */
function DayHeader({ day, organizing, only }: { day: PlanDay; organizing: boolean; only: boolean }) {
  const [name, setName] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const weekday = WEEKDAY_NAME[day.weekday]!
  const remove = async () => {
    if (!confirm(`¿Quitar ${day.name} del plan? Se van sus ${day.items.length} ejercicios de la semana; el historial se conserva.`)) return
    if (!(await removePlanDay(getDB(), day.id))) setMsg('Hay una sesión en curso: terminala o descartala antes de quitar un día.')
  }
  return (
    <>
      <h2 className="title text-2xl">{day.name}</h2>
      {!day.name.toLowerCase().includes(weekday) && <p className="eyebrow -mt-1 text-slate-400">{weekday}</p>}
      {organizing && (name === null ? (
        <div className="grid grid-cols-2 gap-2">
          <Button className="min-h-11 text-sm" aria-label={`Cambiar nombre de ${day.name}`} onClick={() => setName(day.name)}>Cambiar nombre</Button>
          <Button variant="danger" className="min-h-11 text-sm" disabled={only} aria-label={`Quitar ${day.name}`} onClick={() => void remove()}>Quitar día</Button>
        </div>
      ) : (
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); await renamePlanDay(getDB(), day.id, name); setName(null) }}>
          <input aria-label={`Nombre del ${weekday}`} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-12 min-w-0 flex-1 rounded-xl bg-bg px-3 ring-1 ring-line" />
          <Button type="submit" className="min-h-12 shrink-0 text-sm" disabled={!name.trim()}>Guardar nombre</Button>
        </form>
      ))}
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
    </>
  )
}

const UNIT_CHIP: Partial<Record<Unit, string>> = { per_hand: 'Mancuerna · por mano', per_side: 'Barra · por lado', total: 'Polea · kg', bricks: 'Máquina · ladrillos' }

function PlanItemRow({ dayId, dayName, item, exercises, organizing, first, last, only }: { dayId: string; dayName: string; item: PlanItem; exercises: Map<string, Exercise>; organizing: boolean; first: boolean; last: boolean; only: boolean }) {
  const [open, setOpen] = useState(false)
  const ex = exercises.get(item.exerciseId)
  const range = item.rangeOverride ?? ex?.range
  const labels = [ex, ...item.alt.map((a) => exercises.get(a))].flatMap((e) => (e ? [variantLabel(e.name)] : []))
  return (
    <li className="rounded-2xl bg-surface p-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{ex?.name ?? item.exerciseId}{item.optional && <span className="text-slate-400"> (opcional)</span>}</div>
          <div className="text-xs text-slate-400">{range && `${range[0]}-${range[1]} ${ex?.cardio ? 'min' : 'reps'}`}</div>
          {ex && (
            <button aria-expanded={open} onClick={() => setOpen(!open)} className="-ml-1 flex min-h-11 max-w-full items-center truncate px-1 text-left text-xs text-accent">
              {item.alt.length ? `Variantes: ${labels.join(' · ')}` : '+ Variantes'}
            </button>
          )}
        </div>
        <div className="w-36 shrink-0">
          <Stepper compact label="Series" value={item.sets} step={1} min={1} decimal={false} onChange={(v) => v && v <= 8 && void setPlanItemSets(getDB(), dayId, item.exerciseId, v)} />
        </div>
      </div>
      {organizing && (
        <div className="mt-2 grid grid-cols-3 gap-2 border-t border-line pt-2">
          <Button
            className="col-span-3 min-h-11 text-sm"
            aria-pressed={!!item.optional}
            aria-label={`Opcional: ${ex?.name ?? item.exerciseId}`}
            onClick={() => void setPlanItemOptional(getDB(), dayId, item.exerciseId, !item.optional)}
          >
            {item.optional ? 'Es opcional: va al final y se omite en la sesión corta' : 'Hacerlo opcional (va al final)'}
          </Button>
          <Button className="min-h-11 text-sm" disabled={first} aria-label={`Subir ${ex?.name ?? item.exerciseId}`} onClick={() => void moveExerciseInDay(getDB(), dayId, item.exerciseId, -1)}>↑ Subir</Button>
          <Button className="min-h-11 text-sm" disabled={last} aria-label={`Bajar ${ex?.name ?? item.exerciseId}`} onClick={() => void moveExerciseInDay(getDB(), dayId, item.exerciseId, 1)}>↓ Bajar</Button>
          <Button
            variant="danger"
            className="min-h-11 text-sm"
            disabled={only}
            aria-label={`Sacar ${ex?.name ?? item.exerciseId} de ${dayName}`}
            onClick={() => confirm(`¿Sacar ${ex?.name ?? item.exerciseId} de ${dayName}? El historial se conserva.`) && void removeExerciseFromDay(getDB(), dayId, item.exerciseId)}
          >
            Sacar
          </Button>
        </div>
      )}
      {open && ex && <VariantsPanel item={item} base={ex} exercises={exercises} />}
    </li>
  )
}

/** Opciones de un ejercicio del plan: se elige entre ellas en cada sesión; cada variante guarda su historial (D-67). */
function VariantsPanel({ item, base, exercises }: { item: PlanItem; base: Exercise; exercises: Map<string, Exercise> }) {
  const db = getDB()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>(base.unit)
  const included = new Set([item.exerciseId, ...item.alt])
  const candidates = [...exercises.values()].filter((e) => e.family === base.family && !included.has(e.id) && !e.archived)
  return (
    <div role="group" aria-label={`Variantes de ${base.name}`} className="mt-1 space-y-3 border-t border-line pt-3">
      <p className="text-xs text-slate-400">Se ofrecen para elegir cuando hacés el ejercicio en una sesión. Cada variante guarda su propio historial. Vale para todos los días donde está este ejercicio.</p>
      <ul className="space-y-1.5">
        <li className="flex min-h-11 items-center justify-between text-sm"><span>{variantLabel(base.name)}</span><span className="text-xs text-slate-400">la del plan</span></li>
        {item.alt.map((a) => {
          const e = exercises.get(a)
          return (
            <li key={a} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate">{e ? variantLabel(e.name) : a}</span>
              <Button variant="ghost" aria-label={`Quitar ${e?.name ?? a}`} className="shrink-0 text-red-300" onClick={() => void setPlanAlt(db, item.exerciseId, a, false)}>Quitar</Button>
            </li>
          )
        })}
      </ul>
      {candidates.length > 0 && (
        <div className="space-y-1.5">
          <p className="eyebrow text-slate-400">Agregar una que ya existe</p>
          {candidates.map((c) => (
            <Button key={c.id} className="w-full justify-start text-left" onClick={() => void setPlanAlt(db, item.exerciseId, c.id, true)}>+ {c.name}</Button>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <p className="eyebrow text-slate-400">Nueva variante</p>
        <input
          aria-label="Nombre de la variante"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`Ej.: ${base.name.replace(/\s*\(.*\)\s*$/, '')} (máquina)`}
          className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line"
        />
        <div role="group" aria-label="Unidad de la variante" className="flex flex-wrap gap-1.5">
          {(Object.keys(UNIT_CHIP) as Unit[]).map((u) => <Chip key={u} compact active={unit === u} onClick={() => setUnit(u)}>{UNIT_CHIP[u]}</Chip>)}
        </div>
        <Button
          variant="primary"
          className="w-full"
          disabled={!name.trim()}
          onClick={async () => {
            const v = await createVariant(db, base, name.trim(), unit)
            await setPlanAlt(db, item.exerciseId, v.id, true)
            setName('')
          }}
        >
          Crear y agregar
        </Button>
        <p className="text-xs text-slate-400">Copia la configuración de {base.name} (rango, descanso, músculos). El paso de carga se ajusta a la unidad y se puede cambiar en Ejercicios.</p>
      </div>
    </div>
  )
}

function MesoForm({ meso, onDone }: { meso: Mesocycle; onDone: () => void }) {
  const [m, setM] = useState(meso)
  return (
    <Card className="space-y-3">
      <label className="block text-sm">
        <span className="text-slate-400">Inicio (se toma el lunes de esa semana)</span>
        <input type="date" value={m.startDate} onChange={(e) => e.target.value && setM({ ...m, startDate: weekStart(e.target.value) })} className="mt-1 h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
      </label>
      <div className="flex gap-2">
        <Stepper compact label="Semanas de acumulación" value={m.accumulationWeeks} step={1} min={3} decimal={false} onChange={(v) => v && v <= 8 && setM({ ...m, accumulationWeeks: v })} />
        <Stepper compact label="Deload" value={m.deloadWeeks} step={1} min={0} decimal={false} onChange={(v) => v != null && v <= 2 && setM({ ...m, deloadWeeks: v })} />
      </div>
      <PhasePicker
        value={m.phase}
        onChange={(phase) => { const { phase: _p, ...rest } = m; setM(phase ? { ...rest, phase } : rest) }}
        current={{ accumulationWeeks: m.accumulationWeeks, deloadWeeks: m.deloadWeeks }}
        onApply={(s) => setM({ ...m, ...s })}
      />
      {m.deloadFrom && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked onChange={() => { const { deloadFrom: _d, ...rest } = m; setM(rest) }} />
          Deload adelantado al {formatDDMM(m.deloadFrom)} (destildar para volver al calendario normal)
        </label>
      )}
      <label className="block text-sm">
        <span className="text-slate-400">Notas</span>
        <textarea value={m.notes} onChange={(e) => setM({ ...m, notes: e.target.value })} rows={2} className="mt-1 w-full rounded-xl bg-bg p-2 ring-1 ring-line" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancelar</Button>
        <Button variant="primary" onClick={async () => { await saveMesocycle(getDB(), m); onDone() }}>Guardar</Button>
      </div>
    </Card>
  )
}
