import { MoveSetsPanel } from './MoveSetsPanel'
import { TechniqueCard } from '../../ui/TechniqueCard'
import { explainRecommendation } from '../../engine/why'
import { factorsText, type Factor } from '../../engine/factors'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getDB } from '../../data/db'
import { useActiveZones, useExerciseMap, useRules, useSettings } from '../../data/hooks'
import { addSet, deleteSet, removeItem, setItemNote, setItemPain, setSkipped, swapExercise, updateSet } from '../../data/sessionRepo'
import { familyReference, planVariants, variantLabel, variantOptions } from '../../engine/variants'
import { formatDDMM } from '../../engine/dates'
import { rirText } from '../../engine/effort'
import { formatLoad } from '../../engine/load'
import { formatRest } from '../../engine/format'
import { formatSet, lastExposure } from '../../engine/session'
import { setsToProgress, type Recommendation } from '../../engine/progression'
import { nextSetDefaults, pendingWarmups, wouldBeRecord, type SetDraft } from '../../engine/entry'
import { findPRs } from '../../engine/prs'
import { SetBadges } from '../../ui/SetBadges'
import { sessionSets } from '../../engine/comeback'
import { shortRealRest } from '../../engine/restGuide'
import { failureStreak, failureToday, isCompound } from '../../engine/risk'
import type { Comeback } from '../../engine/comeback'
import { reducedSets } from '../../engine/readiness'
import { ZONE_LABELS, type Exercise } from '../../engine/types'
import { lighterVariants, zoneLoad } from '../../engine/zones'
import { markZone } from '../../data/zoneRepo'
import { ZoneChips } from '../zones/ZoneChips'
import { haptic } from '../../lib/haptics'
import { restFromSkip, DEFAULT_WARMUP_REST_SEC } from '../../engine/rest'
import { liveSuggestion } from '../../engine/autoreg'
import { startRest, takeRestSkip } from '../../lib/restTimer'
import { useWakeLock } from '../../lib/wakeLock'
import { BottomBar } from '../../ui/BottomBar'
import { Button } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { OtherLoadPanel } from './OtherLoadPanel'
import { SetEditor } from './SetEditor'
import { WarmupPanel } from './WarmupPanel'
import { SupersetPage } from './SupersetPage'
import { RiskNote } from './RiskNote'
import { todaysRecommendation } from './recommendation'
import { useSessionData } from './useSessionData'

type Draft = SetDraft

/** Cada ejercicio es una pantalla nueva (el key reinicia menú, aproximaciones y edición). */
export function ExercisePage() {
  const { id, idx } = useParams()
  const data = useSessionData(id)
  if (data === undefined) return null // cargando: no mostrar el ejercicio suelto de algo que es una superserie
  const group = data?.session.items[Number(idx)]?.group
  return group ? <SupersetPage key={group} /> : <ExerciseScreen key={idx} />
}

function ExerciseScreen() {
  const { id, idx: idxParam } = useParams()
  const idx = Number(idxParam)
  const navigate = useNavigate()
  const db = getDB()
  const data = useSessionData(id)
  const settings = useSettings()
  const rules = useRules()
  const exercises = useExerciseMap()
  const activeZ = useActiveZones()
  /** Cantidad de series efectivas con la que se pidió una extra: al guardarla, vuelve la tarjeta de "completo". */
  const [extraAt, setExtraAt] = useState<number | null>(null)
  const exerciseId = data?.session.items[idx]?.exerciseId
  const ctx = useLiveQuery(async () => {
    if (!exerciseId) return null
    const ex = await db.exercises.get(exerciseId)
    const family = ex ? await db.exercises.where('family').equals(ex.family).toArray() : []
    const history = await db.sessions.where('exerciseIds').anyOf(family.map((f) => f.id).concat(exerciseId)).toArray()
    return { ex, history, family }
  }, [exerciseId])
  const [editing, setEditing] = useState<string | null>(null)
  const [swapping, setSwapping] = useState(false)
  const [otherLoad, setOtherLoad] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  /** Índice de la serie recién guardada (para animarla) y aviso de récord. */
  const [fresh, setFresh] = useState<number | null>(null)
  const [record, setRecord] = useState<string | null>(null)
  // Peso ofrecido tras una serie floja (D-96): vale para la serie que sigue y queda como el peso de las próximas.
  const [lowered, setLowered] = useState<{ exId: string; after: number; weight: number } | null>(null)
  const [typed, setTyped] = useState<{ exId: string; weight: number | null } | null>(null)
  useWakeLock(data?.session.status === 'in_progress')

  // useLiveQuery devuelve el valor anterior hasta resolver el nuevo: no mezclar ejercicios.
  if (!data || !ctx?.ex || ctx.ex.id !== exerciseId) return null
  const { session, plan } = data
  const item = session.items[idx]!
  const ex = ctx.ex
  const planItem = plan?.items.find((p) => p.exerciseId === item.exerciseId || p.exerciseId === item.swappedFrom)
  const { deload, light, comeback, heat, fewer, holdReason, plannedSets, previous, rec } = todaysRecommendation(ex, session, planItem, ctx.history, settings.kgPerBrick, rules, item.sore)
  const last = lastExposure(ctx.history, ex.id, session.date, session.id)
  const lastW = last?.item.sets.filter((s) => s.type === 'W') ?? []
  const targets = rec.targets
  const done = item.sets
  const doneW = done.filter((s) => s.type === 'W')
  const lastDone = done.at(-1)
  const prs = new Map(findPRs(ex, { item }, previous, settings.kgPerBrick).map((p) => [p.setId, p.kind]))
  const next = nextSetDefaults(done, rec)
  // Mientras no haya efectivas, el peso de trabajo es el que tengas en el stepper (D-43).
  const workWeight = doneW.length === 0 && typed?.exId === ex.id ? typed.weight : next.weight
  const live = session.status === 'in_progress' && !deload ? liveSuggestion({ ex, ...(planItem?.rangeOverride ? { range: planItem.rangeOverride } : {}), done, startWeight: rec.weight, remaining: plannedSets - doneW.length }) : null
  const lowerNow = live != null && !(lowered?.exId === ex.id && lowered.after === doneW.length) ? live : null
  const warmups = pendingWarmups(ex, workWeight, settings.kgPerBrick, previous, done)
  const restSec = settings.restSecOverrides[ex.id] ?? ex.restSec
  const shortRest = last ? shortRealRest(ex, last.item.sets) : null
  const isCardio = ex.unit === 'minutes'
  const options = variantOptions(ex, planItem, ctx.family)
  // Las variantes del plan (p. ej. mancuernas y máquina) se eligen con un toque, sin pasar por el menú.
  const variants = exercises ? planVariants(ex.id, planItem, [...exercises.values()]) : []
  const famRef = rec.status === 'no_history' ? familyReference(ex, ctx.family, ctx.history, session.date) : null
  const prevIdx = idx > 0 ? idx - 1 : null
  const nextIdx = idx < session.items.length - 1 ? idx + 1 : null

  async function log(d: Draft) {
    const isRecord = wouldBeRecord(ex, item, d, previous, settings.kgPerBrick)
    setFresh(item.sets.length)
    haptic(isRecord ? 'record' : 'tap')
    if (isRecord) {
      setRecord(formatSet({ ...d, id: '' }))
      setTimeout(() => setRecord(null), 3200)
    }
    // Si tocaste "Saltar" al empezar esta serie, el descanso real se mide hasta ahí y no hasta que la guardás (D-71).
    const skipped = restFromSkip(item.sets.at(-1)?.doneAt, takeRestSkip(ex.id))
    await addSet(db, session.id, idx, skipped != null ? { ...d, restSec: skipped } : d)
    const warmupRest = settings.warmupRestSec ?? DEFAULT_WARMUP_REST_SEC
    if (d.type === 'W' && restSec > 0 && !isCardio) startRest(restSec, ex.name, undefined, ex.id)
    else if (d.type === 'A' && warmupRest > 0 && !isCardio) startRest(warmupRest, `${ex.name} (aprox.)`, undefined, ex.id)
  }

  const notDone = (it: (typeof session.items)[number]) => {
    const pi = plan?.items.find((p) => p.exerciseId === it.exerciseId || p.exerciseId === it.swappedFrom)
    const target = pi ? sessionSets(session, pi.sets, rules, pi.exerciseId) : 0
    return !it.skipped && !(target > 0 && it.sets.filter((x) => x.type === 'W').length >= target)
  }
  const doneA = done.filter((x) => x.type === 'A').length
  const complete = plannedSets > 0 && doneW.length >= plannedSets
  const inProgress = session.status === 'in_progress'

  // Avisos de patrón (D-75): antes de la primera serie de trabajo, que es cuando se puede decidir cuánto dejar en reserva.
  const notStarted = inProgress && !item.sets.some((x) => x.type === 'W')
  const streak = notStarted && !isCardio ? failureStreak(previous) : 0
  const failed = exercises ? failureToday(session, exercises) : []
  // Zonas con molestia activa que este ejercicio carga (D-76), con variantes que la cargan menos.
  const planOrder = planVariants(ex.id, planItem, [...(exercises?.values() ?? [])]).map((v) => v.id)
  const zoneHits = notStarted && !isCardio ? activeZ.flatMap((z) => { const load = zoneLoad(ex, z.zone); return load ? [{ z, load }] : [] }) : []
  const riskNotes = (
    <>
      {zoneHits.map(({ z, load }) => {
        const lighter = lighterVariants(ex, z.zone, ctx.family, planOrder)
        return (
          <div key={z.zone} role="status" className="space-y-2 rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-100 ring-1 ring-amber-500/30">
            <p>
              {ZONE_LABELS[z.zone]} {z.severity === 'dolor' ? 'con dolor' : 'molesto'}: este ejercicio la carga {load === 'high' ? 'mucho' : 'algo'}. Si querés, dejá 1 o 2 en reserva o hacé una serie menos.
            </p>
            {lighter.length > 0 && (
              <div role="group" aria-label={`Variantes que cargan menos ${ZONE_LABELS[z.zone].toLowerCase()}`} className="space-y-1.5">
                <p className="text-xs text-amber-200">Cargan menos esa zona:</p>
                <div className="flex flex-wrap gap-1.5">
                  {lighter.map((v) => (
                    <Chip
                      key={v.exercise.id}
                      active={false}
                      label={`Cambiar a ${v.exercise.name}`}
                      onClick={async () => {
                        const to = await swapExercise(db, session.id, idx, v.exercise.id)
                        navigate(`/sesion/${session.id}/${to}`, { replace: true })
                      }}
                    >
                      {variantLabel(v.exercise.name)}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
            {z.severity === 'dolor' && <p className="text-xs text-amber-200">Si el dolor sigue, consultá a un profesional.</p>}
          </div>
        )
      })}
      {streak >= rules.failureStreakMin && (
        <RiskNote id={`fail-streak:${session.id}:${ex.id}`}>
          Las últimas {streak} veces terminaste este ejercicio al fallo (RIR 0). Probá dejar 1 o 2 en reserva y mirá cómo responde.
        </RiskNote>
      )}
      {notStarted && shortRest != null && (
        <RiskNote id={`rest-short:${session.id}:${ex.id}`}>
          La última vez descansaste ~{formatRest(shortRest)} entre series. {isCompound(ex) ? 'En un compuesto suelen recomendarse 2 min o más' : 'En un aislado suele alcanzar 1 min o más'}: probá respetar el temporizador y mirá si te rinden más las series siguientes.
        </RiskNote>
      )}
      {notStarted && isCompound(ex) && failed.length >= rules.failureSessionMin && (
        <RiskNote id={`fail-session-ex:${session.id}:${ex.id}`}>Hoy ya llevás {failed.length} compuestos al fallo. En este, si querés, dejá 1 o 2 en reserva.</RiskNote>
      )}
    </>
  )

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <Link to={`/sesion/${session.id}`} aria-label="← Sesión" className="-ml-2 flex size-11 shrink-0 items-center justify-center text-2xl text-slate-300"><span aria-hidden="true">←</span></Link>
        <ol className="flex min-w-0 flex-1 justify-center" aria-label={`Ejercicio ${idx + 1} de ${session.items.length}`}>
          {session.items.map((it, i) => (
            <li key={i} className="min-w-0 max-w-[30px] flex-1">
              <button
                aria-label={`Ir a ${exercises?.get(it.exerciseId)?.name ?? `ejercicio ${i + 1}`}`}
                aria-current={i === idx ? 'step' : undefined}
                onClick={() => i !== idx && navigate(`/sesion/${session.id}/${i}`, { replace: true })}
                className="flex h-11 w-full items-center justify-center"
              >
                <span className={`h-1 w-[80%] rounded-full ${i === idx ? 'bg-slate-100' : notDone(it) ? 'bg-raised' : 'bg-accent-solid'}`} />
              </button>
            </li>
          ))}
        </ol>
        {inProgress ? (
          <button
            aria-label="Más opciones"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
            className="relative -mr-2 flex size-11 items-center justify-center rounded-full text-slate-300 active:bg-raised"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
            {(item.pain || item.note) && <span className="absolute right-2 top-2 size-2 rounded-full bg-accent-solid" />}
          </button>
        ) : <span className="size-11" />}
      </div>

      <header className="space-y-1.5">
        <h1 className="title text-[1.7rem]">{ex.name}</h1>
        <div className="flex flex-wrap gap-1.5 text-xs font-semibold text-slate-300">
          <span className="rounded-full bg-raised px-2.5 py-1">{plannedSets} series</span>
          <span className="rounded-full bg-raised px-2.5 py-1">{ex.range[0]}-{ex.range[1]} {isCardio ? 'min' : 'reps'}{ex.repsPerLeg && ' por pierna'}</span>
          {!isCardio && <span className="rounded-full bg-raised px-2.5 py-1">descanso {formatRest(restSec)}</span>}
        </div>
        {planItem && session.setsDelta?.[planItem.exerciseId] === 1 && <p className="text-xs text-slate-400">Hoy una serie más que el plan: el pump y la carga de la última vez, y cómo llegás hoy, lo permiten.</p>}
        {planItem && session.setsDelta?.[planItem.exerciseId] === -1 && <p className="text-xs text-slate-400">Hoy una serie menos que el plan: la carga venía pesada y hoy llegás cansado.</p>}
        {fewer && plannedSets > reducedSets(plannedSets) && <p className="text-xs text-slate-400">Hoy podés dejarlo en {reducedSets(plannedSets)} series.</p>}
        {inProgress && variants.length > 1 && (
          <div role="group" aria-label="Variante" className="flex flex-wrap gap-1.5 pt-1">
            {variants.map((v) => (
              <Chip
                key={v.id}
                active={v.id === ex.id}
                label={`Variante ${v.name}`}
                onClick={async () => {
                  if (v.id === ex.id) return
                  const to = await swapExercise(db, session.id, idx, v.id)
                  navigate(`/sesion/${session.id}/${to}`, { replace: true })
                }}
              >
                {variantLabel(v.name)}
              </Chip>
            ))}
          </div>
        )}
        {inProgress && variants.length > 1 && item.sets.length > 0 && (
          <p className="text-xs text-slate-400">Ya hiciste series con esta variante: la otra se agrega aparte. Si las cargaste en la que no era, pasalas desde ⋯.</p>
        )}
        {item.swappedFrom && <p className="text-xs text-slate-400">En lugar de {ctx.family.find((f) => f.id === item.swappedFrom)?.name ?? item.swappedFrom}</p>}
      </header>

      {inProgress && menuOpen && (
        <div className="space-y-4 rounded-2xl bg-surface p-3 ring-1 ring-line" role="group" aria-label="Opciones del ejercicio">
          {options.length > 0 && (
            swapping ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-400">Cambiar por:</p>
                {options.map((o) => (
                  <Button
                    key={o.id}
                    className="w-full text-left"
                    onClick={async () => {
                      const to = await swapExercise(db, session.id, idx, o.id)
                      setSwapping(false)
                      setMenuOpen(false)
                      navigate(`/sesion/${session.id}/${to}`, { replace: true })
                    }}
                  >
                    {o.name}
                  </Button>
                ))}
                <Button variant="ghost" className="w-full" onClick={() => setSwapping(false)}>Cancelar</Button>
              </div>
            ) : (
              <Button className="w-full justify-start text-left" onClick={() => setSwapping(true)}>Ocupado → alternativa</Button>
            )
          )}
          {item.sets.length > 0 && <MoveSetsPanel ex={ex} options={options} sessionId={session.id} index={idx} onDone={(to) => { setMenuOpen(false); navigate(`/sesion/${session.id}/${to}`, { replace: true }) }} />}
          {!isCardio && item.sets.length === 0 && (
            otherLoad ? (
              <OtherLoadPanel
                ex={ex}
                planItem={planItem}
                sessionId={session.id}
                index={idx}
                onDone={(to) => { setOtherLoad(false); setMenuOpen(false); navigate(`/sesion/${session.id}/${to}`, { replace: true }) }}
              />
            ) : (
              <Button className="w-full justify-start text-left" onClick={() => setOtherLoad(true)}>Cargar de otra forma (discos, ladrillos…)</Button>
            )
          )}
          {!isCardio && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Molestia o dolor">
              <span className="text-sm text-slate-400">¿Algo te molesta?</span>
              <Chip active={item.pain === 'molestia'} onClick={() => void setItemPain(db, session.id, idx, item.pain === 'molestia' ? null : 'molestia')}>Molestia</Chip>
              <Chip active={item.pain === 'dolor'} onClick={() => void setItemPain(db, session.id, idx, item.pain === 'dolor' ? null : 'dolor')}>Dolor</Chip>
              {item.pain && (
                <div className="basis-full space-y-1.5">
                  <span className="text-sm text-slate-400">¿En qué zona? (opcional)</span>
                  <ZoneChips
                    label="Zona de la molestia"
                    selected={activeZ.map((z) => z.zone)}
                    onToggle={(zone) => void markZone(db, { zone, severity: item.pain!, startedOn: session.date, exerciseId: ex.id, sessionId: session.id })}
                  />
                </div>
              )}
            </div>
          )}
          <Button variant="ghost" className="w-full" disabled={done.length > 0 || item.skipped} onClick={() => { void setSkipped(db, session.id, idx, true); setMenuOpen(false) }}>
            Saltear ejercicio
          </Button>
          {session.status === 'in_progress' && (
            <Button
              variant="ghost"
              className="w-full text-red-300"
              disabled={item.sets.length > 0}
              onClick={async () => {
                if (!confirm(`¿Sacar ${ex.name} de la sesión? No se borra del plan.`)) return
                if (await removeItem(db, session.id, idx)) navigate(`/sesion/${session.id}`, { replace: true })
              }}
            >
              Sacar de la sesión
            </Button>
          )}
          <ItemNote key={item.note ?? ''} initial={item.note ?? ''} onSave={(n) => void setItemNote(db, session.id, idx, n)} />
        </div>
      )}

      {ex.safetyNote && <SafetyNote sessionId={session.id} ex={ex} />}
      <TechniqueCard ex={ex} />
      {ex.note && <p className="text-xs text-slate-400">{ex.note}</p>}

      {riskNotes}
      {!isCardio && (
        <TodayCard rec={rec} ex={ex} deload={deload} light={light} comeback={comeback} kgPerBrick={settings.kgPerBrick} last={last} famRef={famRef} family={ctx.family} holdReason={holdReason} heat={heat} factors={session.factors} sore={item.sore} targetRir={item.targetRir ?? session.targetRir} essential={settings.essential === true} />
      )}
      {isCardio && last && (
        <div className="rounded-2xl bg-surface p-3 text-sm ring-1 ring-line">
          <span className="text-slate-400">La última vez ({formatDDMM(last.date)}): </span>
          {last.item.sets.map(formatSet).join(', ')}
        </div>
      )}

      {item.skipped ? (
        <div className="space-y-3 text-center">
          <p className="text-slate-400">Salteado.</p>
          <Button className="w-full" onClick={() => void setSkipped(db, session.id, idx, false)}>Deshacer salteo</Button>
        </div>
      ) : (
        <>
          {editing == null && doneW.length === 0 && !isCardio && (
            <WarmupPanel ex={ex} suggestions={warmups} loggedCount={doneA} lastLogged={done.filter((x) => x.type === 'A').at(-1)} onLog={log} />
          )}

          <ol className="space-y-2">
            {done.map((s, i) => {
              const wIndex = s.type === 'W' ? done.slice(0, i + 1).filter((x) => x.type === 'W').length - 1 : -1
              const prev = wIndex >= 0 ? lastW[wIndex] : undefined
              return editing === s.id ? (
                <li key={s.id}>
                  <SetEditor
                    ex={ex}
                    kgPerBrick={settings.kgPerBrick}
                    initial={s}
                    askRir={s.id === doneW.at(-1)?.id}
                    submitLabel="Guardar"
                    onSubmit={async (d) => {
                      await updateSet(db, session.id, idx, s.id, { flag: undefined, repsBeforePause: undefined, rir: undefined, ...d })
                      setEditing(null)
                    }}
                    onCancel={() => setEditing(null)}
                    onDelete={async () => {
                      await deleteSet(db, session.id, idx, s.id)
                      setEditing(null)
                    }}
                  />
                </li>
              ) : (
                <li key={s.id} className={fresh === i ? `rounded-2xl ${prs.get(s.id) ? 'animate-record' : 'animate-set-in'}` : undefined}>
                  <button
                    onClick={() => setEditing(s.id)}
                    aria-label={`Editar serie ${i + 1}: ${formatSet(s)}`}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left ${s.type === 'A' ? 'text-slate-400 ring-1 ring-line' : 'bg-surface'}`}
                  >
                    <span className={`digits w-5 text-xl ${s.type === 'A' ? 'text-slate-500' : 'text-accent'}`}>{s.type === 'A' ? 'A' : wIndex + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="digits block text-2xl">{formatSet(s).replace(/^A /, '')}</span>
                      {(prev || s.restSec != null) && (
                        <span className="block text-xs tabular-nums text-slate-500">
                          {s.restSec != null && `descanso ${formatRest(s.restSec)}`}
                          {s.restSec != null && prev && ' · '}
                          {prev && `antes ${formatSet(prev)}`}
                        </span>
                      )}
                    </span>
                    <SetBadges set={s} item={item} pr={prs.get(s.id)} />
                    <span className="text-accent">✓</span>
                  </button>
                </li>
              )
            })}
          </ol>

          {!inProgress && editing == null && done.length > 0 && <MoveSetsPanel ex={ex} options={options} sessionId={session.id} index={idx} onDone={(to) => navigate(`/sesion/${session.id}/${to}`, { replace: true })} />}

          {editing == null && complete && extraAt !== doneW.length && (
            <CompleteCard
              sets={doneW.length}
              planned={plannedSets}
              nextName={nextIdx != null ? exercises?.get(session.items[nextIdx]!.exerciseId)?.name : undefined}
              onNext={() => navigate(nextIdx != null ? `/sesion/${session.id}/${nextIdx}` : `/sesion/${session.id}`)}
              onExtra={() => setExtraAt(doneW.length)}
              {...(!isCardio && doneW.length > 0 && !deload
                ? {
                    ...(doneW.at(-1)!.rir != null ? { rir: doneW.at(-1)!.rir } : {}),
                    ...((item.targetRir ?? session.targetRir) != null ? { target: (item.targetRir ?? session.targetRir)! } : {}),
                    onRir: (r: number | undefined) => void updateSet(db, session.id, idx, doneW.at(-1)!.id, { rir: r }),
                  }
                : {})}
            />
          )}

          {editing == null && lowerNow != null && (
            <div role="note" aria-label="Bajar el peso" className="space-y-2 rounded-2xl bg-surface p-3">
              <p className="text-sm">La serie salió por debajo de las {planItem?.rangeOverride?.[0] ?? ex.range[0]} reps. ¿Bajás a <span className="digits font-semibold">{formatLoad(ex, lowerNow, settings.kgPerBrick)}</span> para las que quedan?</p>
              <Button className="w-full" onClick={() => setLowered({ exId: ex.id, after: doneW.length, weight: lowerNow })}>Bajar a {formatLoad(ex, lowerNow, settings.kgPerBrick)}</Button>
            </div>
          )}

          {editing == null && (!complete || extraAt === doneW.length) && (
            <SetEditor
              key={`${ex.id}-${done.length}-${lowered?.exId === ex.id && lowered.after === doneW.length ? lowered.weight : ''}`}
              ex={ex}
              deload={deload}
              askRir={doneW.length + 1 >= plannedSets}
              onWorkWeightChange={doneW.length === 0 ? (w) => setTyped({ exId: ex.id, weight: w }) : undefined}
              kgPerBrick={settings.kgPerBrick}
              keepInView={done.length > 0}
              initial={{ type: 'W', weight: lowered?.exId === ex.id && lowered.after === doneW.length ? lowered.weight : workWeight, reps: isCardio ? null : next.reps, ...(isCardio ? { minutes: lastW.at(-1)?.minutes ?? ex.range[0] } : {}) }}
              title={`Serie ${doneW.length + 1}${doneW.length >= plannedSets ? ' (extra)' : ''}`}
              hint={lastW[doneW.length] ? `antes ${formatSet(lastW[doneW.length]!)}` : undefined}
              submitLabel="✓"
              onSubmit={log}
            />
          )}

          {editing == null && targets.length > doneW.length + 1 && (
            <ol className="space-y-1 text-sm text-slate-500">
              {targets.slice(doneW.length + 1).map((t, i) => (
                <li key={i} className="flex justify-between px-3.5">
                  <span>Serie {doneW.length + 2 + i} · objetivo</span>
                  <span className="digits text-lg">{next.weight == null ? '—' : formatLoad(ex, next.weight, settings.kgPerBrick)} × {t}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {record && (
        <p role="status" className="animate-toast fixed inset-x-4 top-3 z-20 mx-auto max-w-xl rounded-2xl bg-accent-solid px-4 py-3 text-center font-bold text-on-accent shadow-lg">
          ¡Récord! {record}
        </p>
      )}

      <BottomBar>
        <div className="flex gap-2">
          <Button aria-label="← Anterior" className="w-16 shrink-0 !px-0 text-2xl" disabled={prevIdx == null} onClick={() => prevIdx != null && navigate(`/sesion/${session.id}/${prevIdx}`, { replace: true })}>←</Button>
          <Button
            className="min-w-0 flex-1 text-[15px] leading-tight min-[360px]:text-base"
            disabled={!lastDone || !!item.skipped || editing != null}
            onClick={() => lastDone && void log({ type: lastDone.type, weight: lastDone.weight, reps: lastDone.reps, ...(lastDone.minutes != null ? { minutes: lastDone.minutes } : {}) })}
          >
            Repetir la anterior
          </Button>
          {nextIdx != null ? (
            <Button aria-label="Siguiente →" variant={doneW.length >= plannedSets ? 'primary' : 'secondary'} className="w-16 shrink-0 !px-0 text-2xl" onClick={() => navigate(`/sesion/${session.id}/${nextIdx}`, { replace: true })}>→</Button>
          ) : (
            <Button aria-label="Ver sesión" variant="primary" className="w-16 shrink-0 !px-0 text-2xl" onClick={() => navigate(`/sesion/${session.id}`)}>→</Button>
          )}
        </div>
      </BottomBar>
    </section>
  )
}

/** Cuando ya hiciste las series del plan: lo siguiente es pasar de ejercicio (o sumar una extra). */
function CompleteCard({ sets, planned, nextName, onNext, onExtra, rir, target, onRir }: { sets: number; planned: number; nextName?: string; onNext: () => void; onExtra: () => void; rir?: number; target?: number; onRir?: (r: number | undefined) => void }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const t = setTimeout(() => root.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 200)
    return () => clearTimeout(t)
  }, [])
  return (
    <div ref={root} style={{ scrollMarginBottom: 'calc(var(--bar-h, 160px) + 16px)' }} className="space-y-3 rounded-2xl bg-gradient-to-br from-accent/15 to-surface p-4 text-center ring-1 ring-accent/40">
      <p className="eyebrow text-accent">Ejercicio completo</p>
      <p className="digits text-4xl">{sets}<span className="text-2xl text-slate-400">/{planned} series</span></p>
      {onRir && (
        <div role="group" aria-label="RIR de la última serie" className="space-y-1.5">
          <p className="text-sm text-slate-300">¿Cuántas reps te quedaron en la última serie?{target != null && <span className="text-slate-400"> Meta: {target === 3 ? '3 o más' : target}.</span>}</p>
          <div className="flex justify-center gap-2">
            {[0, 1, 2, 3].map((r) => <Chip key={r} active={rir === r} onClick={() => onRir(rir === r ? undefined : r)}>{r === 3 ? '3+' : r}</Chip>)}
          </div>
        </div>
      )}
      <Button variant="primary" className="w-full" onClick={onNext}>
        <span className="block truncate">{nextName ? `Siguiente: ${nextName} →` : 'Ver la sesión →'}</span>
      </Button>
      <button className="min-h-11 text-sm text-slate-400" onClick={onExtra}>+ Serie extra</button>
    </div>
  )
}

function SafetyNote({ sessionId, ex }: { sessionId: string; ex: Exercise }) {
  const key = `gym.safety.${sessionId}.${ex.id}`
  const [open] = useState(() => {
    try { return localStorage.getItem(key) == null } catch { return true }
  })
  useEffect(() => {
    try { localStorage.setItem(key, '1') } catch { /* sin storage */ }
  }, [key])
  return (
    <details open={open} className="rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-100 ring-1 ring-amber-500/30">
      <summary className="cursor-pointer font-medium">Nota de seguridad</summary>
      <p className="mt-1">{ex.safetyNote}</p>
    </details>
  )
}

function ItemNote({ initial, onSave }: { initial: string; onSave: (n: string) => void }) {
  const [v, setV] = useState(initial)
  return (
    <details className="text-sm" open={!!initial}>
      <summary className="cursor-pointer py-2 text-slate-400">Nota del ejercicio</summary>
      <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== initial && onSave(v)} rows={2} className="w-full rounded-xl bg-bg p-2 ring-1 ring-line" />
    </details>
  )
}

/** Recomendación de hoy en grande + última vez, en una sola tarjeta. */
function TodayCard({
  rec, ex, deload, light, comeback, kgPerBrick, last, famRef, family, holdReason, heat, factors, sore, targetRir, essential,
}: {
  heat: boolean
  essential: boolean
  factors: Factor[] | undefined
  targetRir: number | undefined
  holdReason: 'low' | 'offDay' | 'sore' | 'factor' | null
  sore: 1 | 2 | 3 | undefined
  rec: Recommendation
  ex: Exercise
  deload: boolean
  light: boolean
  comeback: Comeback | null
  kgPerBrick: number
  last: ReturnType<typeof lastExposure>
  famRef: ReturnType<typeof familyReference>
  family: Exercise[]
}) {
  const reduced = deload || comeback != null // carga y series reducidas (deload o vuelta tras una pausa)
  const painAdjusted = !!rec.pain && rec.status === 'same'
  const numeric = rec.weight != null && rec.targets.length > 0 && (reduced || rec.status === 'increase' || rec.status === 'same')
  const label = deload
    ? (light ? 'Deload liviano' : 'Deload')
    : comeback
      ? 'Vuelta'
      : painAdjusted
      ? rec.pain === 'dolor' ? 'Hubo dolor · bajá' : 'Hubo molestia · mantené'
      : rec.held
        ? 'Hoy · mantené el peso'
        : rec.status === 'increase'
          ? 'Hoy · subí'
          : rec.status === 'same' ? 'Hoy · mismo peso' : 'Hoy'
  const big = numeric ? `${formatLoad(ex, rec.weight, kgPerBrick)} × ${rec.targets.join('·')}` : null
  const tone = reduced
    ? 'bg-sky-500/10 ring-sky-500/30'
    : rec.status === 'increase' || rec.status === 'ready_big_jump'
      ? 'bg-gradient-to-br from-accent/15 to-surface ring-accent/40'
      : 'bg-surface ring-line'
  const note = 'mt-1.5 text-xs text-slate-400'
  const [why, setWhy] = useState(false)
  const whyLines = explainRecommendation({ rec, range: ex.range, increment: ex.increment, deload, light, comebackDays: comeback?.days ?? null, holdReason })
  return (
    <div className={`rounded-2xl p-3.5 ring-1 ${tone}`} role="status">
      <p className={`eyebrow ${reduced ? 'text-sky-300' : 'text-accent'}`}>{label}</p>
      {big ? (
        <p className={`digits mt-1 ${big.length > 22 ? 'text-3xl' : 'text-[1.7rem] min-[360px]:text-4xl'} leading-[1.05]`}>{big}</p>
      ) : (
        <p className="mt-1.5 text-lg font-semibold leading-snug">{reduced ? 'Elegí el peso' : rec.message}</p>
      )}
      {deload && <p className={note}>Sin rest-pause ni drops.</p>}
      {!essential && light && <p className={note}>Este ejercicio venía bien: hoy la mitad de las series con el mismo peso de la última vez.</p>}
      {comeback && (
        <p className={note}>
          Hace {comeback.days} días que no entrenás: ~{Math.round(comeback.loadFactor * 100)} % de la carga de la última vez y menos series. Dejá {comeback.rir} en reserva.{deload ? ' Con el deload se usa la reducción más fuerte.' : ''}
        </p>
      )}
      {!reduced && rec.skippedLow && rec.basedOn && <p className={note}>El {formatDDMM(rec.skippedLow.date)} fue un día flojo: se parte de tu última sesión normal ({formatDDMM(rec.basedOn)}){rec.skippedLow.eased ? ', un poco más abajo porque pasó tiempo' : ''}.</p>}
      {rec.pain && <p className={note}>{rec.pain === 'dolor' ? 'Si el dolor sigue, probá otra variante (Ocupado → alternativa) o consultá a un profesional.' : 'Si vuelve a molestar, probá otra variante (Ocupado → alternativa).'}</p>}
      {!essential && rec.note === 'rir_defer' && <p className={note}>Llegaste al tope con 0 reps en reserva: repetí y buscá terminar con 1 en reserva. Si lo repetís, la próxima subís.</p>}
      {!essential && rec.note === 'spike' && <p className={note}>La última vez subiste muchas reps de golpe con este peso: repetilo para confirmar que es tuyo antes de seguir subiendo.</p>}
      {!essential && rec.note === 'rir_hold' && <p className={note}>La última vez terminaste más cerca del fallo que la meta: repetí el peso y las reps, y dejá más en reserva.</p>}
      {!essential && targetRir != null && !deload && comeback == null && <p className={note}>Meta de esfuerzo: {rirText(targetRir)} en la última serie. Cargá el RIR para que la próxima sugerencia lo tenga en cuenta.</p>}
      {!essential && rec.note === 'rir_discount' && <p className={note}>Cargaste mucha reserva, pero al repetir el peso las reps no subieron: sumá una rep y fijate si de verdad te sobraba.</p>}
      {!essential && rec.note === 'rir_fast' && <p className={note}>Te sobraron más reps de las que pedía la meta de esfuerzo: probá sumar hasta 2 reps.</p>}
      {!essential && rec.held && holdReason === 'low' && <p className={note}>Sueño y energía bajos: hoy no se suben cargas. Si te sentís bien, podés subir igual.</p>}
      {rec.held && holdReason === 'factor' && <p className={note}>Hoy ({factorsText(factors ?? [])}): no se suben cargas.</p>}
      {heat && <p className={note}>Hace calor: descansá unos 30 s más entre series y tomá agua.</p>}
      {rec.held && holdReason === 'offDay' && <p className={note}>Venís cansado: hoy no se suben cargas.</p>}
      {holdReason === 'sore' && sore && (
        <p className={note}>
          Agujetas en el músculo ({sore === 3 ? 'muchas' : sore === 2 ? 'bastantes' : 'pocas'}).{' '}
          {rec.held ? (sore >= 2 ? 'Hoy se baja la carga. ' : 'Hoy no se suben cargas. ') : ''}
          {sore >= 2 ? 'Este ejercicio no cuenta como base de progresión.' : ''}
        </p>
      )}
      {rec.status === 'ready_big_jump' && (
        <p className={note}>El siguiente peso es {formatLoad(ex, (rec.weight ?? 0) + ex.increment, kgPerBrick)}. Si subís, el objetivo vuelve a {ex.range[0]} reps.</p>
      )}
      {rec.status === 'same' && rec.bigJumpPct != null && (
        <p className={note}>El incremento es de +{rec.bigJumpPct} %: progresá con reps hasta {rec.repCap}.</p>
      )}
      {rec.status === 'insufficient' && <p className={note}>No sugiero subir hasta tener {setsToProgress(rec.targets.length)} series válidas al mismo peso.</p>}
      {rec.fatigue && rec.status !== 'same' && <p className="mt-1.5 text-xs text-amber-300">Dos sesiones flojas seguidas: considerá bajar 5-10 % o revisar la fatiga.</p>}

      <button type="button" aria-expanded={why} className="-mx-1 mt-1 min-h-11 rounded-xl px-1 text-left text-xs font-medium text-accent" onClick={() => setWhy((v) => !v)}>
        {why ? 'Ocultar el porqué' : '¿Por qué esta sugerencia?'}
      </button>
      {why && (
        <ul className="mb-1 space-y-1 rounded-xl bg-raised p-2.5 text-xs text-slate-300">
          {whyLines.map((l) => <li key={l}>{l}</li>)}
        </ul>
      )}

      <div className="mt-2.5 border-t border-line pt-2 text-sm">
        {last ? (
          <>
            <span className="text-slate-400">La última vez ({formatDDMM(last.date)}): </span>
            {last.item.sets.map(formatSet).join(', ')}
            {last.item.confidence && last.item.confidence !== 'alta' && <span className="ml-1 rounded bg-amber-500/15 px-1 text-xs text-amber-300">conf. {last.item.confidence}</span>}
            {last.item.note && <p className="mt-1 text-xs text-slate-400">{last.item.note}</p>}
          </>
        ) : (
          <>
            <span className="text-slate-400">Sin historial para esta variante.</span>
            {famRef && (
              <p className="mt-1 text-xs text-slate-400">
                Referencia de familia, no equivalente: {family.find((f) => f.id === famRef.exerciseId)?.name} {formatLoad(family.find((f) => f.id === famRef.exerciseId)!, famRef.weight, kgPerBrick)} ({formatDDMM(famRef.date)}).
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
