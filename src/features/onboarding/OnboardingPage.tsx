import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useLink } from '../../coach/link'
import { getDB } from '../../data/db'
import { completeOnboarding } from '../../data/onboardingRepo'
import { parseKg } from '../../engine/bodyweight'
import { toISODate } from '../../engine/dates'
import { blankPlan, starterExercises, starterPlan, type Gear, type Level } from '../../engine/onboarding'
import { buildSplit, defaultWeekdays, GOAL_LABEL, GOALS, rankSplits, splitReasons, type Goal, type Prefs, type Split } from '../../engine/splits'
import { MAX_DAYS, MAX_PRIORITY } from '../../engine/planBuilder'
import { MUSCLE_LABELS, type Muscle, type Phase, type PlanDay } from '../../engine/types'
import { isInstalled, isIOS } from '../../lib/install'
import { BottomBar } from '../../ui/BottomBar'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { AcceptDisclaimer } from '../../ui/Disclaimer'
import { Chip } from '../../ui/Stepper'
import { PRIORITY, WEEK } from '../plan/options'
import { SplitInfo, splitLine } from '../plan/SplitInfo'
import { ImportFlow } from '../settings/ImportFlow'
import { SOLO, useTrainBlock } from '../coach/useTrainBlock'
import { CoachBanner } from '../coach/CoachBanner'
import { VENTA } from '../../venta/config'
import { useTermsAcceptedAt } from '../../venta/store'
import { LegalLinks } from '../venta/LegalLinks'
import { PlanWarning } from '../venta/PlanWarning'
import { DraftPlan } from './DraftPlan'

const GOAL_HINT: Record<Goal, string> = {
  muscle: 'Aumentar el tamaño de los músculos.',
  fat: 'Bajar grasa sin perder músculo.',
  strength: 'Levantar más peso en los ejercicios básicos.',
  lower: 'Más trabajo de tren inferior.',
  maintain: 'Sostener lo que ya tenés.',
}
const GOAL_ORDER: Goal[] = ['muscle', 'fat', 'strength', ...GOALS.filter((g) => g !== 'muscle' && g !== 'fat' && g !== 'strength')]
const GOAL_OPTIONS: [Goal | null, string, string][] = [...GOAL_ORDER.map((g): [Goal, string, string] => [g, GOAL_LABEL[g], GOAL_HINT[g]]), [null, 'No sé todavía', 'Te proponemos algo general.']]
const DAY_COUNTS = Array.from({ length: MAX_DAYS }, (_, i) => i + 1)
const PHASE_OF: Partial<Record<Goal, Phase>> = { muscle: 'bulk', fat: 'cut', maintain: 'maintain' }
const LEVELS: [Level, string, string][] = [
  ['new', 'Recién empiezo o vuelvo', 'Menos series por semana y ejercicios fáciles de aprender.'],
  ['trained', 'Ya vengo entrenando', 'Volumen habitual y básicos con barra, si tenés.'],
]
const GEAR: [Gear, string, string][] = [
  ['gym', 'Gimnasio completo', 'Máquinas, poleas, barras y mancuernas.'],
  ['barbell', 'Barra en casa', 'Barra, discos, banco, soporte y mancuernas.'],
  ['dumbbells', 'Solo mancuernas', 'Mancuernas y un banco.'],
]

type Step = 'welcome' | 'goal' | 'days' | 'you' | 'split' | 'plan'
const STEPS: Step[] = ['goal', 'days', 'you', 'split', 'plan']

function Option({ active, title, hint, onClick }: { active: boolean; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`w-full rounded-2xl p-4 text-left ring-1 ${active ? 'bg-accent/15 ring-accent' : 'bg-surface ring-line'}`}>
      <span className={`block font-semibold ${active ? 'text-accent' : ''}`}>{title}</span>
      <span className="block text-sm text-slate-400">{hint}</span>
    </button>
  )
}

/** Alta de quien instala la app sin datos (D-132): objetivo, días, cómo venís, planes sugeridos y retoques (C-09). No guarda nada hasta el final. */
export function OnboardingPage() {
  const link = useLink()
  const block = useTrainBlock()
  const [step, setStep] = useState<Step>(VENTA ? 'goal' : 'welcome') // en venta la bienvenida es TermsGate
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const termsAt = useTermsAcceptedAt()
  const acceptedAt = VENTA ? termsAt : checkedAt
  const [goal, setGoal] = useState<Goal | null | undefined>(undefined)
  const [level, setLevel] = useState<Level | null>(null)
  const [gear, setGear] = useState<Gear | null>(null)
  const [weight, setWeight] = useState('')
  const [days, setDays] = useState<number[]>([])
  const [priority, setPriority] = useState<Muscle[]>([])
  const [plan, setPlan] = useState<PlanDay[]>([])
  const [splitId, setSplitId] = useState<string | null>(null)
  const [edited, setEdited] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pool = useMemo(() => (gear ? starterExercises(gear) : []), [gear])

  function go(to: Step) {
    setStep(to)
    window.scrollTo(0, 0)
  }
  function back() {
    if (step === 'plan' && edited && !confirm('Si volvés, se pierden los cambios que le hiciste al plan. ¿Volver igual?')) return
    go(STEPS[STEPS.indexOf(step) - 1] ?? 'welcome')
  }
  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : cur.length >= MAX_DAYS ? cur : [...cur, d]))
  const togglePriority = (m: Muscle) => setPriority((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : cur.length >= MAX_PRIORITY ? cur : [...cur, m]))

  const prefs: Prefs = { goal: goal ?? 'muscle', days: days.length, level: level ?? 'new', short: false }
  // Acá ya elegiste los días: solo entran los planes que los usan todos (D-138).
  const options = rankSplits(prefs).filter((s) => s.templates.length === days.length)
  const split = options.find((s) => s.id === splitId) ?? options[0]

  function next() {
    if (step === 'you') setSplitId(null) // con otras respuestas, arranca de nuevo en el recomendado
    go(STEPS[STEPS.indexOf(step) + 1]!)
  }
  function makePlan(s: Split | undefined) {
    if (!gear || !level) return
    setPlan(s ? starterPlan({ gear, level, weekdays: days, priority, build: (i) => buildSplit(s, i) }) : blankPlan(days))
    setEdited(false)
    go('plan')
  }

  async function finish() {
    if (!gear || !level || busy) return
    setBusy(true)
    setError('')
    try {
      // Si sale bien, la app deja de estar vacía y esta pantalla se reemplaza sola por Hoy.
      const ok = await completeOnboarding(getDB(), { gear, level, phase: (goal && PHASE_OF[goal]) ?? null, weightText: weight, plan, acceptedAt }, toISODate(new Date()))
      if (!ok) setError('No se pudo guardar: la app ya tiene datos. Cerrala y volvé a abrirla.')
    } catch {
      setError('No se pudo guardar el plan. Probá de nuevo; si sigue, liberá espacio en el celular.')
    }
    setBusy(false)
  }

  if (step === 'welcome') {
    return (
      <section className="space-y-4">
        <h1 className="title text-3xl">Bienvenido</h1>
        <p className="text-slate-300">Anotás tus series y la app te sugiere el peso y las reps de la próxima vez. Unas preguntas y armás tu plan; todo se puede cambiar después.</p>
        {!isInstalled() && (
          <p role="note" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
            {isIOS()
              ? 'Primero instalala: Compartir → Agregar a inicio, y abrila desde el ícono. En iPhone, lo que cargues acá en el navegador no pasa a la app instalada.'
              : 'Conviene instalarla: menú del navegador → Instalar app (o Agregar a la pantalla principal).'}
          </p>
        )}
        <CoachBanner />
        {link?.role === 'athlete' && !link.pending && <p role="status" className="rounded-xl bg-surface p-3 text-sm ring-1 ring-line">Conectado con {link.trainerName}. Todavía no te mandó un plan: esperalo o armá uno mientras tanto.</p>}
        {!link && <Link to="/unirme" className={LINK_BUTTON}>Tengo un código de entrenador</Link>}
        {!link && SOLO && <p className="text-sm text-slate-400">Tus datos quedan solo en este dispositivo.</p>}
        {block === 'no-link' ? <p className="text-sm text-slate-400">Para usar la app necesitás el código de tu entrenador o gimnasio.</p> : (
          <>
            <AcceptDisclaimer at={checkedAt} onChange={setCheckedAt} />
            <Button variant="primary" className="w-full" disabled={checkedAt === null} onClick={() => go('goal')}>Empezar</Button>
          </>
        )}
        <ImportFlow label="Ya tengo un backup" />
      </section>
    )
  }

  const weightOk = !weight.trim() || parseKg(weight) != null
  const ready = { welcome: true, goal: goal !== undefined, days: days.length > 0, you: level !== null && gear !== null && weightOk, split: !!split, plan: plan.every((d) => d.items.length > 0) }[step]

  return (
    <section className="space-y-4">
      <p className="eyebrow text-slate-400">Paso {STEPS.indexOf(step) + 1} de {STEPS.length}</p>

      {step === 'goal' && (
        <>
          <h1 className="title text-3xl">¿Cuál es tu objetivo?</h1>
          <div role="group" aria-label="Objetivo" className="space-y-2">
            {GOAL_OPTIONS.map(([g, title, hint]) => <Option key={title} active={goal === g} title={title} hint={hint} onClick={() => setGoal(g)} />)}
          </div>
          {VENTA && <ImportFlow label="Ya tengo un backup" />}
          <LegalLinks />
        </>
      )}

      {step === 'days' && (
        <>
          <h1 className="title text-3xl">¿Cuántos días a la semana?</h1>
          <div role="group" aria-label="Días por semana" className="grid grid-cols-3 gap-2">
            {DAY_COUNTS.map((n) => (
              <button key={n} type="button" aria-pressed={days.length === n} aria-label={n === 1 ? '1 día' : `${n} días`} onClick={() => setDays(defaultWeekdays(n))} className={`digits min-h-16 rounded-2xl text-2xl ring-1 ${days.length === n ? 'bg-accent/15 text-accent ring-accent' : 'bg-surface ring-line'}`}>{n}</button>
            ))}
          </div>
          {days.length > 0 && (
            <Card className="space-y-2">
              <p className="eyebrow text-slate-400">Qué días (podés cambiarlos)</p>
              <div role="group" aria-label="Días" className="flex flex-wrap gap-1.5">
                {WEEK.map(([d, label]) => <Chip key={d} active={days.includes(d)} onClick={() => toggleDay(d)}>{label}</Chip>)}
              </div>
            </Card>
          )}
        </>
      )}

      {step === 'you' && (
        <>
          <h1 className="title text-3xl">Cómo entrenás</h1>
          <p className="eyebrow text-slate-400">Tu experiencia</p>
          <div role="group" aria-label="Experiencia" className="space-y-2">
            {LEVELS.map(([l, title, hint]) => <Option key={l} active={level === l} title={title} hint={hint} onClick={() => setLevel(l)} />)}
          </div>
          <p className="eyebrow text-slate-400">Con qué contás</p>
          <div role="group" aria-label="Equipo" className="space-y-2">
            {GEAR.map(([g, title, hint]) => <Option key={g} active={gear === g} title={title} hint={hint} onClick={() => setGear(g)} />)}
          </div>
          <Card className="space-y-2">
            <p className="eyebrow text-slate-400">Qué querés priorizar (hasta {MAX_PRIORITY}, opcional)</p>
            <div role="group" aria-label="Prioridad" className="flex flex-wrap gap-1.5">
              {PRIORITY.map((m) => <Chip key={m} active={priority.includes(m)} onClick={() => togglePriority(m)}>{MUSCLE_LABELS[m]}</Chip>)}
            </div>
          </Card>
          <Card className="space-y-2">
            <label htmlFor="alta-peso" className="eyebrow block text-slate-400">Tu peso en kg (opcional)</label>
            <input id="alta-peso" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
            {!weightOk && <p role="alert" className="text-sm text-red-300">Poné un número entre 20 y 400, o dejalo vacío.</p>}
          </Card>
        </>
      )}

      {step === 'split' && split && (
        <>
          <header className="space-y-1">
            <h1 className="title text-3xl">Planes sugeridos</h1>
            <p className="text-sm text-slate-400">Para {days.length === 1 ? '1 día' : `${days.length} días`} por semana. Elegí uno; después podés cambiarle lo que quieras.</p>
          </header>
          <PlanWarning />
          <ul aria-label="Planes sugeridos" className="space-y-2">
            {options.map((s, i) => (
              <li key={s.id} className="space-y-3">
                <Option active={s.id === split.id} title={i === 0 ? `${s.name} · Recomendado` : s.name} hint={s.summary} onClick={() => setSplitId(s.id)} />
                {s.id === split.id && (
                  <div className="space-y-2 px-4 pb-2">
                    <p className="text-xs text-slate-400">{splitLine(s)}</p>
                    {i === 0 && <p className="text-sm text-slate-300">{splitReasons(s, prefs).join(' ')}</p>}
                    <details>
                      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">A favor, en contra y para quién</summary>
                      <SplitInfo split={s} />
                    </details>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {step === 'plan' && gear && (
        <>
          <header className="space-y-1">
            <h1 className="title text-3xl">Tu plan</h1>
            <p className="text-sm text-slate-400">Tocá un ejercicio para cambiarlo o sacarlo. Es un punto de partida: cambiá lo que quieras.</p>
          </header>
          <PlanWarning />
          <DraftPlan plan={plan} exercises={pool} onChange={(p) => { setPlan(p); setEdited(true) }} />
        </>
      )}

      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

      <BottomBar>
        {step === 'split' ? (
          <div className="space-y-2">
            <Button variant="primary" className="w-full" onClick={() => makePlan(split)}>Ver los ejercicios</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={back}>Atrás</Button>
              <Button onClick={() => makePlan(undefined)}>Lo armo yo</Button>
            </div>
          </div>
        ) : (
          <div className={VENTA && step === 'goal' ? 'grid' : 'grid grid-cols-[auto_1fr] gap-2'}>
            {!(VENTA && step === 'goal') && <Button variant="ghost" onClick={back}>Atrás</Button>}
            {step === 'plan'
              ? <Button variant="primary" disabled={!ready || busy} onClick={() => void finish()}>{ready ? 'Usar este plan' : 'Falta completar días'}</Button>
              : <Button variant="primary" disabled={!ready} onClick={next}>Siguiente</Button>}
          </div>
        )}
      </BottomBar>
    </section>
  )
}
