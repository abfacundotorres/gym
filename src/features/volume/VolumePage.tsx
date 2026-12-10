import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { getDB } from '../../data/db'
import { useExerciseMap, useSettings } from '../../data/hooks'
import { addDays, formatDDMM, toISODate, weekStart } from '../../engine/dates'
import { num } from '../../engine/format'
import { mesocycleWeek, pausedWeeks, volumeStatus, weekVolume, type VolumeStatus } from '../../engine/periodization'
import { PHASE_LABEL, phaseAt, phaseVolumeTarget } from '../../engine/phase'
import { MUSCLES, MUSCLE_LABELS, type Muscle, type Session } from '../../engine/types'
import { rampVolumeTarget } from '../../engine/volume'
import { muscleCeiling } from '../../engine/mrv'
import { setVolumeMax } from '../../data/volumeRepo'
import { Button, Card } from '../../ui/Button'

const STATUS: Record<VolumeStatus, { label: string; bar: string; text: string }> = {
  below: { label: 'por debajo', bar: 'bg-amber-400', text: 'text-amber-300' },
  in: { label: 'en rango', bar: 'bg-accent', text: 'text-accent' },
  above: { label: 'por encima', bar: 'bg-sky-400', text: 'text-sky-300' },
}

export function VolumePage() {
  const thisMonday = weekStart(toISODate(new Date()))
  const [monday, setMonday] = useState(thisMonday)
  const [open, setOpen] = useState<Muscle | null>(null)
  const settings = useSettings()
  const exercises = useExerciseMap()
  const sessions = useLiveQuery(() => getDB().sessions.where('date').between(addDays(monday, -7), addDays(monday, 6), true, true).toArray(), [monday])
  const mesos = useLiveQuery(() => getDB().mesocycles.toArray())
  const started = mesos?.filter((m) => weekStart(m.startDate) <= monday).sort((a, b) => (a.startDate < b.startDate ? -1 : 1)).at(-1)
  const sinceStart = useLiveQuery(() => (started ? getDB().sessions.where('date').aboveOrEqual(started.startDate).toArray() : Promise.resolve([] as Session[])), [started?.startDate])
  const allSessions = useLiveQuery(() => getDB().sessions.toArray())
  if (!sessions || !exercises || !mesos || !sinceStart || !allSessions) return null
  // El objetivo es el de la fase del mesociclo de esa semana (en cut, 80 % de los rangos de Ajustes).
  const phase = phaseAt(mesos, monday)
  // Rampa dentro del bloque (D-104): solo en semanas de acumulación del mesociclo en curso en esa semana.
  const mw = started ? mesocycleWeek(started, monday, pausedWeeks(started, sinceStart, monday)) : null
  const ramp = mw && !mw.isDeload && started!.accumulationWeeks >= 2 ? { week: mw.week, of: started!.accumulationWeeks } : null
  const targetOf = (m: Muscle) => {
    const t = phaseVolumeTarget(settings.volumeTarget[m], phase)
    return ramp ? rampVolumeTarget(t, ramp.week, ramp.of) : t
  }

  const cur = weekVolume(sessions, monday, exercises)
  const prev = weekVolume(sessions, addDays(monday, -7), exercises)
  const scaleMax = Math.max(25, ...MUSCLES.map((m) => Math.max(cur[m]?.total ?? 0, targetOf(m)[1] * 1.2)))
  const pct = (v: number) => `${(v / scaleMax) * 100}%`
  const statuses = MUSCLES.map((m) => volumeStatus(cur[m]?.total ?? 0, targetOf(m)))
  const inRange = statuses.filter((s) => s === 'in').length
  const belowCount = statuses.filter((s) => s === 'below').length

  // Techo personal (D-108): con lo que respondiste de carga y pump, hasta cuántas series por semana parece que recuperás.
  const ceilings = MUSCLES.flatMap((m) => { const c = muscleCeiling(m, allSessions, exercises, settings.volumeTarget[m]); return c ? [c] : [] })

  return (
    <section className="space-y-4">
      <h1 className="title text-3xl">Volumen</h1>
      <div className="flex items-center gap-2">
        <Button aria-label="Semana anterior" className="w-14 !px-0 text-xl" onClick={() => setMonday(addDays(monday, -7))}>←</Button>
        <p className="flex-1 text-center">
          <span className="eyebrow block text-slate-400">{monday === thisMonday ? 'Esta semana' : 'Semana'}</span>
          <span className="digits text-xl">{formatDDMM(monday)}–{formatDDMM(addDays(monday, 6))}</span>
        </p>
        <Button aria-label="Semana siguiente" className="w-14 !px-0 text-xl" disabled={monday >= thisMonday} onClick={() => setMonday(addDays(monday, 7))}>→</Button>
      </div>
      <Card className="flex items-center gap-4">
        <p className="digits text-5xl text-accent">{inRange}<span className="text-2xl text-slate-400">/{MUSCLES.length}</span></p>
        <p className="text-sm text-slate-300">músculos en rango esta semana{belowCount > 0 && <span className="block text-xs text-slate-400">{belowCount} por debajo</span>}</p>
      </Card>
      {ceilings.length > 0 && (
        <Card className="space-y-2">
          <h2 className="font-semibold">Tu techo de volumen</h2>
          <p className="text-xs text-slate-400">En estas semanas con más series dijiste que la carga fue pesada (o pesada con poco pump). Es una pista, no un diagnóstico: también influyen el sueño y la comida.</p>
          <ul className="space-y-1 text-sm">
            {ceilings.map((c) => (
              <li key={c.muscle} className="flex items-center gap-2">
                <span className="flex-1">{MUSCLE_LABELS[c.muscle]}: se pasó en {c.overWeeks} de {c.weeks} semanas; techo probable {num(c.ceiling)}</span>
                <Button className="!px-3 text-xs" onClick={() => void setVolumeMax(getDB(), c.muscle, c.ceiling)}>Usar {num(c.ceiling)} de máximo</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {ramp && (
        <p role="status" className="rounded-xl bg-accent/10 px-3 py-2 text-xs text-slate-300">Semana {ramp.week} de {ramp.of} del bloque: el objetivo sube de a poco, del piso hacia el techo de tu rango.</p>
      )}
      {phase === 'cut' && (
        <p role="status" className="rounded-xl bg-accent/10 px-3 py-2 text-xs text-slate-300">Objetivo ajustado a {PHASE_LABEL[phase]}: 80 % de los rangos de Ajustes.</p>
      )}
      <details className="text-xs text-slate-400">
        <summary className="flex min-h-11 cursor-pointer items-center">Cómo se lee</summary>
        <p className="mt-1">Series efectivas por músculo: 1 por primario, ½ por secundario, drop = ½. La franja gris es el rango objetivo; la línea fina y el número chico, la semana anterior.</p>
      </details>
      <ul className="space-y-1">
        {MUSCLES.map((m) => {
          const v = cur[m]?.total ?? 0
          const p = prev[m]?.total ?? 0
          const target = targetOf(m)
          const st = volumeStatus(v, target)
          const diff = v - p
          return (
            <li key={m}>
              <button
                className="w-full rounded-xl px-2 py-2.5 text-left active:bg-surface"
                aria-expanded={open === m}
                onClick={() => setOpen(open === m ? null : m)}
              >
                <div className="mb-1 flex items-baseline gap-2 text-sm">
                  <span className="flex-1">{MUSCLE_LABELS[m]}</span>
                  <span className={`text-xs font-medium ${STATUS[st].text}`}>{STATUS[st].label}</span>
                  <span className="digits w-10 text-right text-xl">{num(v)}</span>
                  <span className="w-12 text-right text-xs tabular-nums text-slate-500">{diff === 0 ? '=' : `${diff > 0 ? '+' : ''}${num(diff)}`}</span>
                </div>
                <div className="relative h-3 rounded-full bg-raised" aria-hidden>
                  <div className="absolute inset-y-0 rounded-sm bg-slate-500/30" style={{ left: pct(target[0]), width: pct(target[1] - target[0]) }} />
                  <div className={`absolute inset-y-0 left-0 rounded-full ${STATUS[st].bar}`} style={{ width: pct(v) }} />
                  {p > 0 && <div className="absolute -inset-y-0.5 w-0.5 bg-white" style={{ left: pct(p) }} title={`Semana anterior: ${num(p)}`} />}
                </div>
              </button>
              {open === m && (
                <ul className="mb-2 space-y-1 rounded-2xl bg-surface p-3 text-sm">
                  {(cur[m]?.from ?? []).length === 0 ? (
                    <li className="text-slate-400">Sin series esta semana. Objetivo {target[0]}-{target[1]}.</li>
                  ) : (
                    cur[m]!.from.map((f) => (
                      <li key={`${f.exerciseId}-${f.role}`} className="flex justify-between gap-2">
                        <span className="truncate">{exercises.get(f.exerciseId)?.name ?? f.exerciseId}</span>
                        <span className="tabular-nums text-slate-400">{num(f.sets)}{f.role === 'secondary' && ' (sec.)'}</span>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
