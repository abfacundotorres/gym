import { useMemo, useState } from 'react'
import { useActiveZones } from '../../data/hooks'
import { swapInDay, swapOptions } from '../../engine/onboarding'
import { MAX_SETS } from '../../engine/planBuilder'
import { dayFatigue, FATIGUE_BUDGET } from '../../engine/fatigue'
import { dayMinutes } from '../../engine/splits'
import { addableExercises, addPlanItem, buildExercise, UNIT_DEFAULTS } from '../../engine/planEdit'
import { MUSCLE_LABELS, MUSCLES, ZONE_LABELS, type Exercise, type Muscle, type PlanDay, type Unit } from '../../engine/types'
import { zoneLoad, type ActiveZone } from '../../engine/zones'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { WEEKDAY_NAME } from '../plan/options'

type Open = { day: string; kind: 'item'; id: string } | { day: string; kind: 'add' } | null

/** Zonas con molestia activa que el ejercicio carga mucho (D-140). */
const sore = (ex: Exercise | undefined, zones: ActiveZone[]) => (ex ? zones.filter((z) => zoneLoad(ex, z.zone) === 'high').map((z) => ZONE_LABELS[z.zone].toLowerCase()) : [])

function SoreTag({ names }: { names: string[] }) {
  return names.length ? <span className="block text-xs text-amber-300">carga {names.join(' y ')}</span> : null
}

function Pick({ options: all, zones, onPick }: { options: Exercise[]; zones: ActiveZone[]; onPick: (id: string) => void }) {
  // Con una molestia activa, primero los que no la cargan.
  const options = zones.length ? [...all].sort((a, b) => sore(a, zones).length - sore(b, zones).length) : all
  return (
    <ul className="space-y-1.5">
      {options.map((e) => <li key={e.id}><Button className="w-full text-left text-sm" onClick={() => onPick(e.id)}><span>{e.name}<SoreTag names={sore(e, zones)} /></span></Button></li>)}
    </ul>
  )
}

function RangeEdit({ name, range, onChange }: { name: string; range: [number, number]; onChange: (r: [number, number]) => void }) {
  const [text, setText] = useState([String(range[0]), String(range[1])])
  const parse = (t: string[]): [number, number] | null => {
    const [a, b] = t.map(Number)
    return t.every((x) => /^\d{1,2}$/.test(x)) && a! >= 1 && a! <= b! && b! <= 50 ? [a!, b!] : null
  }
  const set = (i: 0 | 1, v: string) => {
    const next = i === 0 ? [v, text[1]!] : [text[0]!, v]
    setText(next)
    const r = parse(next)
    if (r) onChange(r)
  }
  const input = (i: 0 | 1, label: string) => <input aria-label={`${label}: ${name}`} inputMode="numeric" value={text[i]} onChange={(e) => set(i, e.target.value)} className="digits h-11 w-14 rounded-xl bg-bg text-center ring-1 ring-line" />
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 text-sm">Reps de {input(0, 'Reps mínimas')} a {input(1, 'Reps máximas')}</div>
      {!parse(text) && <p role="alert" className="text-xs text-red-300">Poné dos números de 1 a 50, de menor a mayor.</p>}
    </div>
  )
}

const UNIT_LABEL: [Unit, string][] = [['total', 'Kg totales'], ['per_hand', 'Por mano'], ['per_side', 'Por lado (barra o discos)']]

function NewExercise({ muscle, exercises, onCreate }: { muscle: Muscle; exercises: Exercise[]; onCreate: (ex: Exercise) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>('total')
  if (!open) return <Button className="w-full text-sm" onClick={() => setOpen(true)}>Crear otro de {MUSCLE_LABELS[muscle].toLowerCase()}</Button>
  const taken = exercises.some((e) => e.name.toLowerCase() === name.trim().toLowerCase())
  return (
    <div className="space-y-2 rounded-xl bg-bg p-3 ring-1 ring-line">
      <input aria-label="Nombre del ejercicio nuevo" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Nombre del ejercicio" className="h-11 w-full rounded-xl bg-surface px-3 ring-1 ring-line" />
      <div role="group" aria-label="Cómo se carga" className="flex flex-wrap gap-1.5">{UNIT_LABEL.map(([u, l]) => <Chip key={u} compact active={unit === u} onClick={() => setUnit(u)}>{l}</Chip>)}</div>
      {taken && <p className="text-xs text-amber-200">Ya hay uno con ese nombre.</p>}
      <Button className="w-full text-sm" disabled={!name.trim() || taken} onClick={() => {
        // Id propio: no puede coincidir con un ejercicio que el alumno haya creado por su cuenta.
        onCreate(buildExercise({ id: `e_${crypto.randomUUID()}`, name, family: '', unit, ...UNIT_DEFAULTS[unit], primary: [muscle] }))
        setOpen(false); setName('')
      }}>Crear y sumar</Button>
    </div>
  )
}

/** Plan en borrador (D-132, D-138): cambiar, sacar y sumar ejercicios y series antes de guardar nada. Con `own`, marca los que todavía no tenés. */
export function DraftPlan({ plan, exercises, own, pace, onChange, onCreate, reps = false }: {
  plan: PlanDay[]
  exercises: Exercise[]
  own?: Set<string>
  pace?: number
  onChange: (p: PlanDay[]) => void
  /** Con esto se puede crear un ejercicio que no está (lo usa el entrenador, C-02). */
  onCreate?: (ex: Exercise) => void
  /** Mostrar y editar el rango de repeticiones. */
  reps?: boolean
}) {
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])
  const mine = useActiveZones()
  const zones = onCreate ? [] : mine // al armarle el plan a un alumno no cuentan las molestias de este celular
  const [open, setOpen] = useState<Open>(null)
  const [muscle, setMuscle] = useState<Muscle>('chest')
  const muscles = MUSCLES.filter((m) => exercises.some((e) => e.primary.includes(m)))

  const edit = (id: string, f: (d: PlanDay) => PlanDay) => onChange(plan.map((d) => (d.id === id ? f(d) : d)))
  const setSets = (d: PlanDay, ex: string, sets: number) => edit(d.id, (x) => ({ ...x, items: x.items.map((i) => (i.exerciseId === ex ? { ...i, sets } : i)) }))

  const anySore = plan.some((d) => d.items.some((i) => sore(byId.get(i.exerciseId), zones).length > 0))

  return (
    <>
    {anySore && <p role="note" className="rounded-2xl bg-surface p-3 text-sm text-slate-300">Hay ejercicios que cargan una zona con molestia: están marcados. Podés cambiarlos acá, o guardar igual y en Plan te propongo ajustes que se deshacen cuando pase.</p>}
    <ol className="space-y-3" aria-label="Plan">
      {plan.map((d) => (
        <li key={d.id}>
          <Card className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <input aria-label={`Nombre del ${WEEKDAY_NAME[d.weekday]}`} value={d.name} maxLength={40} onChange={(e) => edit(d.id, (x) => ({ ...x, name: e.target.value }))} className="title h-11 min-w-0 flex-1 border-b border-line bg-transparent text-xl" />
              <span className="eyebrow text-slate-400">{WEEKDAY_NAME[d.weekday]}</span>
            </div>
            {d.items.length === 0 && <p className="text-sm text-slate-400">Sumá al menos un ejercicio.</p>}
            <ul className="space-y-1">
              {d.items.map((i) => {
                const name = byId.get(i.exerciseId)?.name ?? i.exerciseId
                const isOpen = open?.kind === 'item' && open.day === d.id && open.id === i.exerciseId
                return (
                  <li key={i.exerciseId}>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : { day: d.id, kind: 'item', id: i.exerciseId })} className="min-h-11 min-w-0 flex-1 text-left text-sm">{name}{own && !own.has(i.exerciseId) && <span className="ml-1.5 text-xs text-accent">nuevo</span>}{reps ? <span className="digits block text-xs text-slate-400">{(i.rangeOverride ?? byId.get(i.exerciseId)?.range ?? []).join('–')} reps</span> : i.rangeOverride && <span className="block text-xs text-slate-400">{i.rangeOverride[0]}-{i.rangeOverride[1]} reps</span>}<SoreTag names={sore(byId.get(i.exerciseId), zones)} /></button>
                      <button type="button" aria-label={`Menos series: ${name}`} disabled={i.sets <= 1} onClick={() => setSets(d, i.exerciseId, i.sets - 1)} className="size-11 rounded-xl bg-raised text-lg disabled:opacity-40">−</button>
                      <span className="digits w-6 text-center" aria-label={`${i.sets} series`}>{i.sets}</span>
                      <button type="button" aria-label={`Más series: ${name}`} disabled={i.sets >= MAX_SETS} onClick={() => setSets(d, i.exerciseId, i.sets + 1)} className="size-11 rounded-xl bg-raised text-lg disabled:opacity-40">+</button>
                    </div>
                    {isOpen && (
                      <div role="group" aria-label={`Cambiar ${name}`} className="space-y-2 py-2">
                        {reps && <RangeEdit name={name} range={i.rangeOverride ?? byId.get(i.exerciseId)?.range ?? [8, 12]} onChange={(range) => edit(d.id, (x) => ({ ...x, items: x.items.map((y) => (y.exerciseId === i.exerciseId ? { ...y, rangeOverride: range } : y)) }))} />}
                        <Button variant="danger" className="w-full text-sm" onClick={() => { edit(d.id, (x) => ({ ...x, items: x.items.filter((y) => y.exerciseId !== i.exerciseId) })); setOpen(null) }}>Sacar</Button>
                        <p className="eyebrow text-slate-400">Cambiar por</p>
                        <Pick options={swapOptions(d, i.exerciseId, exercises)} zones={zones} onPick={(to) => { edit(d.id, (x) => swapInDay(x, i.exerciseId, to, exercises)); setOpen(null) }} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            {d.items.length > 0 && <p className="text-xs text-slate-400">{d.items.reduce((a, i) => a + i.sets, 0)} series · unos {dayMinutes(d, byId, pace)} min · desgaste {dayFatigue(d, byId).total} de {FATIGUE_BUDGET}</p>}
            {open?.kind === 'add' && open.day === d.id ? (
              <div role="group" aria-label={`Sumar a ${d.name}`} className="space-y-2">
                <div role="group" aria-label="Músculo" className="flex flex-wrap gap-1.5">
                  {muscles.map((m) => <Chip key={m} compact active={muscle === m} onClick={() => setMuscle(m)}>{MUSCLE_LABELS[m]}</Chip>)}
                </div>
                <Pick options={addableExercises(d, exercises).filter((e) => e.primary.includes(muscle))} zones={zones} onPick={(id) => onChange(addPlanItem(plan, d.id, id))} />
                {onCreate && <NewExercise key={muscle} muscle={muscle} exercises={exercises} onCreate={(ex) => { onCreate(ex); onChange(addPlanItem(plan, d.id, ex.id)) }} />}
                <Button variant="ghost" className="w-full" onClick={() => setOpen(null)}>Listo</Button>
              </div>
            ) : (
              <Button className="w-full text-sm" onClick={() => setOpen({ day: d.id, kind: 'add' })}>+ Sumar ejercicio</Button>
            )}
          </Card>
        </li>
      ))}
    </ol>
    </>
  )
}
