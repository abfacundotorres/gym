import { useMemo, useState } from 'react'
import { useActiveZones } from '../../data/hooks'
import { swapInDay, swapOptions } from '../../engine/onboarding'
import { MAX_SETS } from '../../engine/planBuilder'
import { dayFatigue, FATIGUE_BUDGET } from '../../engine/fatigue'
import { dayMinutes } from '../../engine/splits'
import { addableExercises, addPlanItem } from '../../engine/planEdit'
import { MUSCLE_LABELS, MUSCLES, ZONE_LABELS, type Exercise, type Muscle, type PlanDay } from '../../engine/types'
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

/** Plan en borrador (D-132, D-138): cambiar, sacar y sumar ejercicios y series antes de guardar nada. Con `own`, marca los que todavía no tenés. */
export function DraftPlan({ plan, exercises, own, pace, onChange }: { plan: PlanDay[]; exercises: Exercise[]; own?: Set<string>; pace?: number; onChange: (p: PlanDay[]) => void }) {
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])
  const zones = useActiveZones()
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
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : { day: d.id, kind: 'item', id: i.exerciseId })} className="min-h-11 min-w-0 flex-1 text-left text-sm">{name}{own && !own.has(i.exerciseId) && <span className="ml-1.5 text-xs text-accent">nuevo</span>}{i.rangeOverride && <span className="block text-xs text-slate-400">{i.rangeOverride[0]}-{i.rangeOverride[1]} reps</span>}<SoreTag names={sore(byId.get(i.exerciseId), zones)} /></button>
                      <button type="button" aria-label={`Menos series: ${name}`} disabled={i.sets <= 1} onClick={() => setSets(d, i.exerciseId, i.sets - 1)} className="size-11 rounded-xl bg-raised text-lg disabled:opacity-40">−</button>
                      <span className="digits w-6 text-center" aria-label={`${i.sets} series`}>{i.sets}</span>
                      <button type="button" aria-label={`Más series: ${name}`} disabled={i.sets >= MAX_SETS} onClick={() => setSets(d, i.exerciseId, i.sets + 1)} className="size-11 rounded-xl bg-raised text-lg disabled:opacity-40">+</button>
                    </div>
                    {isOpen && (
                      <div role="group" aria-label={`Cambiar ${name}`} className="space-y-2 py-2">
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
