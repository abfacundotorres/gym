import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { needsBackupReminder } from '../../data/backup'
import { backupOneTap, ONE_TAP_MSG } from '../../data/backupAction'
import { getDB, SETTINGS_KEY } from '../../data/db'
import { useRules } from '../../data/hooks'
import { activeSession, discardSession, finishStaleSession, startSession } from '../../data/sessionRepo'
import { comebackFor, daysOff, type Comeback } from '../../engine/comeback'
import { dayLabel } from '../../engine/dayLabel'
import { rirText, targetRir } from '../../engine/effort'
import { addDays, formatDDMM, toISODate, weekStart, weekdayOf, WEEKDAYS_ES } from '../../engine/dates'
import { REACTIVE_TEXT } from '../../engine/reactive'
import { deloadSuggestion, mesocycleEnd, mesocycleWeek, pausedWeeks, type DeloadReason } from '../../engine/periodization'
import { deloadThisWeek, dismissDeloadSuggestion, dismissRestartOffer, META_DELOAD_DISMISSED, META_RESTART_DISMISSED, postponeDeloadThisWeek, restartMesocycle, toggleSkipped } from '../../data/planRepo'
import { restartOffer } from '../../engine/restart'
import { num } from '../../engine/format'
import { PHASE_LABEL } from '../../engine/phase'
import type { Rules } from '../../engine/rules'
import { sessionProgress } from '../../engine/session'
import { paceOf, TIME_OPTIONS, trimToTime } from '../../engine/timeCap'
import { MUSCLE_LABELS, type Exercise, type Muscle, type PlanDay, type Readiness, type Session } from '../../engine/types'
import { FACTORS, FACTOR_HINT, FACTOR_LABEL, type Factor } from '../../engine/factors'
import { SORE_LABEL, musclesToAsk, type SorenessMap } from '../../engine/soreness'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { BlockedPage } from '../coach/BlockedPage'
import { useTrainBlock } from '../coach/useTrainBlock'
import { CoachBanner } from '../coach/CoachBanner'
import { AccessNotice } from '../venta/AccessNotice'
import { LegalLinks } from '../venta/LegalLinks'
import { OnboardingPage } from '../onboarding/OnboardingPage'
import { ZonesCard } from '../zones/ZonesCard'

export function TodayPage() {
  const db = getDB()
  const navigate = useNavigate()
  const today = toISODate(new Date())
  const wd = weekdayOf(today)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [readinessFor, setReadinessFor] = useState<PlanDay | null>(null)
  const [burnedOut, setBurnedOut] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [backupMsg, setBackupMsg] = useState<string | null>(null)
  const rules = useRules()
  const block = useTrainBlock()

  const data = useLiveQuery(async () => {
    const monday = weekStart(today)
    const [exerciseCount, planDays, settings, allSessions, active, meso, exercises, marks, dismissed, restartDismissed] = await Promise.all([
      db.exercises.count(),
      db.planDays.orderBy('weekday').toArray(),
      db.settings.get(SETTINGS_KEY),
      db.sessions.toArray(),
      activeSession(db),
      db.mesocycles.where('status').equals('active').first(),
      db.exercises.toArray(),
      db.dayMarks.where('date').between(monday, addDays(monday, 6), true, true).toArray(),
      db.meta.get(META_DELOAD_DISMISSED),
      db.meta.get(META_RESTART_DISMISSED),
    ])
    const exMap = new Map(exercises.map((e) => [e.id, e]))
    const appSessions = allSessions.filter((s) => s.source === 'app' && s.finishedAt != null)
    const thisWeek = allSessions.filter((s) => weekStart(s.date) === monday)
    return {
      exerciseCount, planDays, exMap, active, meso, marks, thisWeek, allSessions, monday,
      latestBw: await db.bodyweights.orderBy('date').last(),
      kgPerBrick: settings?.value.kgPerBrick ?? 4.2,
      dismissedThisWeek: dismissed?.value === monday,
      restartDismissed: restartDismissed?.value === monday,
      lastBackupAt: settings?.value.lastBackupAt ?? null,
      sessionTimes: appSessions.map((s) => s.finishedAt!),
    }
  })

  if (!data) return null

  if (data.exerciseCount === 0) return <OnboardingPage />
  // Con una sesión en curso no se corta: la termina normalmente.
  if (block && !data.active) return <BlockedPage block={block} />

  const scheduled = data.planDays.find((p) => p.weekday === wd)
  const plan = data.planDays.find((p) => p.id === pickedId) ?? scheduled
  const paused = data.meso ? pausedWeeks(data.meso, data.allSessions, today) : []
  const week = data.meso ? mesocycleWeek(data.meso, today, paused) : null
  const mesoEnded = !!data.meso && !week && today >= mesocycleEnd(data.meso, paused)
  const finished = data.allSessions.filter((s) => s.status === 'finished')
  const suggestion = week && !week.isDeload
    ? deloadSuggestion(data.planDays.flatMap((p) => p.items.map((i) => i.exerciseId)), data.exMap, finished, data.kgPerBrick, burnedOut, data.meso?.phase)
    : null
  const restart = !data.restartDismissed && !data.active ? restartOffer(data.meso, data.allSessions, today) : null
  const showSuggestion = !!suggestion?.reasons.length && (burnedOut || !data.dismissedThisWeek)

  const nextPlan = (() => {
    for (let i = 1; i <= 7; i++) {
      const date = addDays(today, i)
      const p = data.planDays.find((x) => x.weekday === weekdayOf(date))
      if (p) return { date, name: dayLabel(p, data.planDays) }
    }
    return null
  })()
  const doneThisWeek = data.thisWeek.filter((x) => x.status === 'finished' && !x.extra).length
  const mesoProgress = week ? Math.min(1, (week.week - 1 + Math.min(1, doneThisWeek / Math.max(1, data.planDays.length))) / week.total) : 0

  // Vuelta tras una pausa (D-74): se ofrece al empezar y se puede desactivar.
  const comeback = comebackFor(daysOff(data.allSessions, today), rules)

  async function begin(p: PlanDay, readiness?: Readiness, comebackDays?: number, how: How = {}) {
    const rir = week && !week.isDeload && data!.meso ? targetRir(week.week, data!.meso.accumulationWeeks) : null
    const s = await startSession(db, p, today, week ? data!.meso!.id : null, readiness, Date.now(), !!week?.isDeload, false, comebackDays, { ...how, targetRir: rir, rampWeek: week && !week.isDeload ? week.week : null })
    navigate(`/sesion/${s.id}`)
  }

  async function saveBackup() {
    setBackupMsg(ONE_TAP_MSG[await backupOneTap(getDB())])
  }

  return (
    <section className="space-y-4">
      <CoachBanner />
      <AccessNotice />
      {(needsBackupReminder(data.lastBackupAt, data.sessionTimes) || backupMsg) && (
        <div role="status" aria-label="Backup pendiente" className="space-y-2 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
          {needsBackupReminder(data.lastBackupAt, data.sessionTimes) && <p>Tenés sesiones sin respaldar. Los datos están solo en este celu.</p>}
          {needsBackupReminder(data.lastBackupAt, data.sessionTimes) && <Button variant="primary" className="w-full" onClick={() => void saveBackup()}>Guardar backup ahora</Button>}
          {backupMsg && <p>{backupMsg}</p>}
        </div>
      )}
      <header>
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow text-slate-400"><span>{WEEKDAYS_ES[wd]}</span> {formatDDMM(today)}</p>
          {week && (
            <span className="flex items-center gap-1.5">
              {data.meso?.phase && <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">{PHASE_LABEL[data.meso.phase]}</span>}
              <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-semibold text-slate-300">Semana {week.week} de {week.total}</span>
            </span>
          )}
        </div>
        <h1 className="title mt-1.5 text-4xl">{plan ? dayLabel(plan, data.planDays) : 'Día libre'}</h1>
        {week && !week.isDeload && data.meso && targetRir(week.week, data.meso.accumulationWeeks) != null && (
          <p className="mt-2 text-sm text-slate-300">Esta semana: <span className="font-semibold">{rirText(targetRir(week.week, data.meso.accumulationWeeks)!)}</span> en cada serie; un punto más en los compuestos y uno menos en los aislados.</p>
        )}
        {(week?.pausedWeeks || week?.isDeload) && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {week?.isDeload && <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">deload</span>}
            {week?.pausedWeeks ? <span>pausa de {week.pausedWeeks} {week.pausedWeeks === 1 ? 'semana' : 'semanas'}</span> : null}
          </p>
        )}
        {week && (
          <div className="mt-4" role="progressbar" aria-label="Avance del mesociclo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mesoProgress * 100)}>
            <div className="h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-accent-solid" style={{ width: `${mesoProgress * 100}%` }} /></div>
            <p className="mt-1.5 flex justify-between text-xs text-slate-400">
              <span>Mesociclo</span>
              <span>{doneThisWeek} de {data.planDays.length} sesiones esta semana</span>
            </p>
          </div>
        )}
      </header>

      <WeekStrip today={today} planDays={data.planDays} sessions={data.thisWeek.filter((s) => !s.extra)} skipped={data.marks.map((m) => m.date)} />

      {mesoEnded && (
        <Link to="/plan/revision" className="block rounded-xl bg-accent/10 p-3 text-sm text-accent ring-1 ring-accent/40">
          Terminó el mesociclo. Tocá para ver la revisión y planificar el siguiente.
        </Link>
      )}
      {week?.isDeload && (
        <div className="space-y-2 rounded-xl bg-sky-500/10 p-3 text-sm text-sky-200 ring-1 ring-sky-500/30">
          <p>
            {rules.deloadMode === 'rest'
              ? 'Semana sin pesas: descansá. Si querés entrenar igual, la sesión sale liviana: la mitad de las series y −20 % de carga.'
              : `Semana de deload: la mitad de las series, −${rules.deloadMode === 'light' ? 20 : 10} % de carga, sin rest-pause ni drops.`}
          </p>
          <Button className="w-full" onClick={() => void postponeDeloadThisWeek(db, data.meso!, today)}>Esta semana es normal</Button>
          <p className="text-xs text-sky-200/70">Entrenás normal y el deload pasa a la semana que viene.</p>
        </div>
      )}
      {restart && (
        <Card className="space-y-3">
          <p className="font-medium">Pasaron {restart.days} días sin entrenar</p>
          <p className="text-sm text-slate-300">
            Tu bloque iba por la semana {restart.week}, con la meta de reserva más baja y el deload cerca. Tras una pausa así conviene arrancar de nuevo:
            un bloque nuevo desde esta semana vuelve a la semana 1, con más reserva y las series del plan. Tus ejercicios y tu historial no cambian.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => void dismissRestartOffer(db, today)}>Seguir donde estaba</Button>
            <Button variant="primary" onClick={() => void restartMesocycle(db, data.meso!, today, restart.days)}>Bloque nuevo</Button>
          </div>
        </Card>
      )}
      {showSuggestion && suggestion && (
        <Card className="space-y-3">
          <p className="font-medium">Sugerencia: adelantar el deload</p>
          <ul className="list-disc pl-5 text-sm text-slate-300">
            {suggestion.reasons.flatMap((r) => (r === 'accumulated' ? suggestion.signals.map((g) => REACTIVE_TEXT[g]) : [reasonText(r, suggestion)])).map((t) => <li key={t}>{t}</li>)}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => { setBurnedOut(false); void dismissDeloadSuggestion(db, today) }}>Ahora no</Button>
            <Button variant="primary" onClick={() => { setBurnedOut(false); void deloadThisWeek(db, data.meso!, today) }}>Deload esta semana</Button>
          </div>
        </Card>
      )}

      <ZonesCard today={today} />

      {data.active ? (
        <ActiveSessionCard
          rules={rules}
          session={data.active}
          plan={data.planDays.find((p) => p.id === data.active!.planDayId)}
          exMap={data.exMap}
          stale={data.active.date < today}
          onContinue={(idx) => navigate(idx != null ? `/sesion/${data.active!.id}/${idx}` : `/sesion/${data.active!.id}`)}
          onFinish={() => void finishStaleSession(db, data.active!)}
          onDiscard={() => confirm('¿Descartar la sesión? Se borran todas las series registradas.') && void discardSession(db, data.active!.id)}
        />
      ) : readinessFor ? (
        <ReadinessCheck
          comeback={comeback}
          ask={musclesToAsk(readinessFor.items.flatMap((i) => { const e = data.exMap.get(i.exerciseId); return e ? [e] : [] }), data.allSessions, data.exMap, today)}
          plan={readinessFor}
          exMap={data.exMap}
          pace={paceOf(data.allSessions, data.exMap)}
          deload={!!week?.isDeload}
          rules={rules}
          onDone={(r, back, how) => void begin(readinessFor, r, back ? comeback?.days : undefined, how)}
        />
      ) : (
        <>
          {plan ? (
            <Card className="!py-2">
              <p className="eyebrow flex justify-between py-2 text-slate-400">
                <span>{plan.items.length} ejercicios · {plan.items.reduce((n, i) => n + i.sets, 0)} series</span>
              </p>
              <ol>
                {(showAll ? plan.items : plan.items.slice(0, 4)).map((it) => (
                  <li key={it.exerciseId} className="flex justify-between gap-3 border-t border-line py-2.5">
                    <span>
                      {data.exMap.get(it.exerciseId)?.name ?? it.exerciseId}
                      {it.optional && <span className="text-slate-400"> (opcional)</span>}
                    </span>
                    <span className="digits text-lg text-slate-400">{it.sets}×</span>
                  </li>
                ))}
              </ol>
              {plan.items.length > 4 && (
                <button className="flex min-h-11 w-full items-center justify-between border-t border-line text-sm text-slate-400" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
                  <span>{showAll ? 'Ver menos' : `+ ${plan.items.length - 4} más`}</span>
                  <span aria-hidden="true">{showAll ? '▴' : '▾'}</span>
                </button>
              )}
            </Card>
          ) : (
            <Card className="space-y-1">
              <p className="eyebrow text-slate-400">Hoy descansás</p>
              {nextPlan ? (
                <p className="text-lg">
                  Próximo: <span className="font-semibold">{nextPlan.name}</span> · {formatDDMM(nextPlan.date)}
                </p>
              ) : (
                <p className="text-slate-400">No hay entrenamientos planificados.</p>
              )}
            </Card>
          )}
          {plan && (
            <Button variant="primary" className="title w-full !min-h-16 text-2xl tracking-wider" onClick={() => setReadinessFor(plan)}>
              Empezar
            </Button>
          )}
          {week && !week.isDeload && !showSuggestion && (
            <button className="w-full py-2 text-left text-sm text-slate-500" onClick={() => setBurnedOut(true)}>Me siento quemado</button>
          )}
          <details className="text-sm" open={!plan}>
            <summary className="cursor-pointer py-2 text-slate-400">{plan ? 'Hacer otro día' : 'Elegí qué entrenar'}</summary>
            <div className="mt-2 grid gap-2">
              {data.planDays.map((p) => (
                <Button key={p.id} variant={p.id === plan?.id ? 'primary' : 'secondary'} onClick={() => setPickedId(p.id)}>
                  {dayLabel(p, data.planDays)}
                </Button>
              ))}
            </div>
          </details>
          <Link to="/extra" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-surface px-3.5 text-sm">
            <span>Sesión extra: elegir qué hacer hoy</span>
            <span aria-hidden="true" className="text-slate-500">›</span>
          </Link>
          {(data.latestBw || data.meso?.phase === 'cut' || data.meso?.phase === 'bulk') && (
            <Link to="/peso" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-surface px-3.5 text-sm">
              <span className="min-w-0 truncate">
                {data.latestBw && data.latestBw.date >= data.monday
                  ? <>Peso de esta semana: <span className="font-semibold">{num(data.latestBw.kg)} kg</span> ✓</>
                  : <>Anotar el peso de esta semana{data.latestBw && <span className="text-slate-400"> (último {num(data.latestBw.kg)} kg, {formatDDMM(data.latestBw.date)})</span>}</>}
              </span>
              <span aria-hidden="true" className="text-slate-500">›</span>
            </Link>
          )}
        </>
      )}
      <LegalLinks />
    </section>
  )
}

function ActiveSessionCard({ rules, session, plan, exMap, stale, onContinue, onFinish, onDiscard }: { rules: Rules; session: Session; plan: PlanDay | undefined; exMap: Map<string, Exercise>; stale: boolean; onContinue: (idx: number | null) => void; onFinish: () => void; onDiscard: () => void }) {
  const prog = sessionProgress(session, plan, rules)
  const next = prog.currentIndex != null ? exMap.get(session.items[prog.currentIndex]!.exerciseId)?.name : undefined
  return (
    <Card className="space-y-3 ring-2 ring-accent/60">
      <p className="eyebrow text-accent">{stale ? `Quedó sin terminar · ${formatDDMM(session.date)}` : `Sesión en curso · ${formatDDMM(session.date)}`}</p>
      <p className="title text-2xl">{plan?.name ?? 'Sesión'}</p>
      <p className="text-sm text-slate-300">
        <span className="tabular-nums">{prog.doneSets}/{prog.totalSets}</span> series{next && <> · sigue <span className="font-semibold">{next}</span></>}
      </p>
      <Button variant="primary" className="w-full" onClick={() => onContinue(prog.currentIndex)}>Continuar</Button>
      {stale && (
        <div className={prog.doneSets > 0 ? 'grid grid-cols-2 gap-2' : ''}>
          {prog.doneSets > 0 && <Button onClick={onFinish}>Terminar así</Button>}
          <Button variant="danger" className="w-full" onClick={onDiscard}>Descartar</Button>
        </div>
      )}
    </Card>
  )
}

function reasonText(r: DeloadReason, s: { stagnantShare: number; readinessAvg: number | null }): string {
  if (r === 'stagnation') return `${Math.round(s.stagnantShare * 100)} % de los ejercicios estancados o en baja.`
  if (r === 'readiness') return `Sueño y energía promedio ${String(s.readinessAvg?.toFixed(1)).replace('.', ',')} en las últimas 3 sesiones.`
  if (r === 'accumulated') return 'Se juntaron varias señales de fatiga.'
  if (r === 'workload') return 'Venís marcando la carga como pesada en la mayoría de los músculos.'
  return 'Te sentís quemado.'
}

function WeekStrip({ today, planDays, sessions, skipped }: { today: string; planDays: PlanDay[]; sessions: { date: string; status: string; planDayId: string }[]; skipped: string[] }) {
  const db = getDB()
  const monday = weekStart(today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label="Semana">
      {days.map((d) => {
        const plan = planDays.find((p) => p.weekday === weekdayOf(d))
        const done = sessions.find((s) => s.date === d && s.status === 'finished')
        const inProgress = sessions.some((s) => s.date === d && s.status === 'in_progress')
        const isSkipped = skipped.includes(d)
        const canSkip = !!plan && !done && d <= today
        const state = done ? 'hecho' : inProgress ? 'en curso' : isSkipped ? 'salteado' : plan ? (d < today ? 'pendiente' : 'planificado') : 'descanso'
        return (
          <li key={d}>
            <button
              disabled={!canSkip}
              onClick={() => plan && void toggleSkipped(db, d, plan.id)}
              aria-label={`${WEEKDAYS_ES[weekdayOf(d)]} ${formatDDMM(d)}: ${state}${canSkip ? (isSkipped ? '. Tocá para desmarcar' : '. Tocá para marcar salteado') : ''}`}
              className={`flex h-16 w-full flex-col items-center justify-center rounded-2xl text-[11px] font-semibold ring-1 ${d === today ? 'ring-2 ring-accent' : 'ring-transparent'} ${done ? 'bg-accent-solid text-on-accent' : isSkipped ? 'bg-surface text-slate-500 line-through' : plan ? 'bg-surface text-slate-100' : 'text-slate-600'}`}
            >
              <span className="uppercase">{WEEKDAYS_ES[weekdayOf(d)]!.slice(0, 2)}</span>
              <span className="digits text-lg">{d.slice(8)}</span>
              <span className="h-3 text-[10px] leading-3">{done ? '✓' : inProgress ? '…' : plan && !isSkipped ? '•' : ''}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function ScaleRow({ label, value, set }: { label: string; value: number | null; set: (n: number) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-sm text-slate-300">{label}</p>
      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            aria-pressed={value === n}
            onClick={() => set(n)}
            className={`digits h-14 rounded-2xl text-2xl ring-1 ${value === n ? 'bg-accent/15 text-accent ring-accent' : 'bg-raised ring-transparent'}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

interface How { soreness?: SorenessMap; offDay?: boolean; factors?: Factor[]; timeCap?: Session['timeCap'] }

function ReadinessCheck({ comeback, ask, plan, exMap, pace, deload, rules, onDone }: {
  comeback: Comeback | null; ask: Muscle[]; plan: PlanDay; exMap: Map<string, Exercise>; pace: ReturnType<typeof paceOf>; deload: boolean; rules: Rules
  onDone: (r?: Readiness, back?: boolean, how?: How) => void
}) {
  const [sleep, setSleep] = useState<number | null>(null)
  const [minutes, setMinutes] = useState<number | null>(null)
  const [offDay, setOffDay] = useState(false)
  const [sore, setSore] = useState<SorenessMap>({})
  const [factors, setFactors] = useState<Factor[]>([])
  const [back, setBack] = useState(true)
  const trim = trimToTime(plan, exMap, minutes ?? Infinity, pace.factor, { ...(deload ? { deload } : {}), ...(back && comeback ? { comebackDays: comeback.days } : {}) }, rules)
  const how = (): How => ({ soreness: sore, offDay, factors, ...(minutes != null && trim.changed ? { timeCap: { minutes, sets: trim.sets } } : {}) })
  const name = (id: string) => exMap.get(id)?.name ?? id
  return (
    <Card className="space-y-4">
      {comeback && (
        <div className="space-y-1">
          <Chip active={back} onClick={() => setBack(!back)}>Vuelta tras {comeback.days} días</Chip>
          <p className="text-xs text-slate-400">
            {back
              ? `Hoy: ~${Math.round(comeback.loadFactor * 100)} % de la carga de la última vez, menos series y ${comeback.rir} en reserva. Esta sesión no cuenta como base de progresión.`
              : 'Hoy entrenás como siempre, con las sugerencias normales.'}
          </p>
        </div>
      )}
      <div role="group" aria-label="Tiempo disponible" className="space-y-2">
        <p className="text-sm text-slate-300">¿Cuánto tiempo tenés?</p>
        <div className="flex flex-wrap gap-1.5">
          <Chip compact active={minutes == null} onClick={() => setMinutes(null)}>Sin apuro</Chip>
          {TIME_OPTIONS.map((m) => <Chip key={m} compact active={minutes === m} onClick={() => setMinutes(m)}>{m} min</Chip>)}
        </div>
        <p className="text-xs text-slate-400">La sesión completa lleva unos {trim.fullMinutes} min{pace.measured ? ' a tu ritmo de las últimas sesiones' : ' (cálculo general: todavía no conozco tu ritmo)'}.</p>
        {minutes != null && (trim.changed ? (
          <div role="status" className="space-y-1 rounded-xl bg-bg p-3 text-sm">
            <p className="font-medium">Hoy, unos {trim.minutes} min:</p>
            <ul>{Object.entries(trim.sets).map(([id, n]) => <li key={id} className="flex justify-between gap-3 py-0.5"><span>{name(id)}</span><span className="digits text-slate-400">{n}×</span></li>)}</ul>
            {trim.dropped.length > 0 && <p className="text-xs text-slate-400">Afuera: {trim.dropped.map(name).join(', ')}.</p>}
          </div>
        ) : <p role="status" className="text-sm text-accent">Entra completa.</p>)}
      </div>
      <div className="space-y-1">
        <Chip active={offDay} onClick={() => setOffDay(!offDay)}>Vengo a duras penas</Chip>
        {offDay && <p className="text-xs text-slate-400">Hoy no se suben cargas: mismo peso que la última vez y una serie menos por ejercicio.</p>}
      </div>
      <div role="group" aria-label="Factores del día" className="space-y-2">
        <p className="text-sm text-slate-300">¿Algo más que influya hoy?</p>
        <div className="flex flex-wrap gap-2">
          {FACTORS.map((f) => (
            <Chip key={f} compact active={factors.includes(f)} onClick={() => setFactors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]))}>
              {FACTOR_LABEL[f]}
            </Chip>
          ))}
        </div>
        {FACTORS.filter((f) => factors.includes(f)).map((f) => (
          <p key={f} className="text-xs text-slate-400"><span className="font-semibold text-slate-300">{FACTOR_LABEL[f]}:</span> {FACTOR_HINT[f]}</p>
        ))}
      </div>
      {ask.length > 0 && (
        <div role="group" aria-label="Agujetas" className="space-y-2">
          <p className="text-sm text-slate-300">¿Cómo estás de agujetas?</p>
          <ul className="space-y-1.5">
            {ask.map((m) => (
              <li key={m} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm">{MUSCLE_LABELS[m]}</span>
                {([1, 2, 3] as const).map((n) => (
                  <Chip
                    key={n}
                    compact
                    active={sore[m] === n}
                    label={`${MUSCLE_LABELS[m]}: agujetas ${SORE_LABEL[n].toLowerCase()}`}
                    onClick={() => setSore((cur) => { const { [m]: _x, ...rest } = cur; return cur[m] === n ? rest : { ...rest, [m]: n } })}
                  >
                    {SORE_LABEL[n]}
                  </Chip>
                ))}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400">
            {Object.keys(sore).length === 0
              ? 'Sin marcar = sin agujetas. Poco: no se sube carga. Bastante o mucho: se baja 5 % o 10 % y ese ejercicio no cuenta como base de progresión.'
              : 'Solo se baja la carga de los ejercicios de esos músculos.'}
          </p>
        </div>
      )}
      <ScaleRow label="¿Cómo dormiste?" value={sleep} set={setSleep} />
      <ScaleRow label="¿Energía?" value={null} set={(energy) => sleep != null && onDone({ sleep, energy }, back, how())} />
      <Button variant="ghost" className="w-full" onClick={() => onDone(undefined, back, how())}>Omitir y empezar</Button>
    </Card>
  )
}
