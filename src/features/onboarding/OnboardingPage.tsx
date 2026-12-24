import { useState } from 'react'
import { Link } from 'react-router'
import { useLink } from '../../coach/link'
import { getDB } from '../../data/db'
import { completeOnboarding } from '../../data/onboardingRepo'
import { parseKg } from '../../engine/bodyweight'
import { toISODate } from '../../engine/dates'
import { blankPlan, starterExercises, starterPlan, type Gear, type Level } from '../../engine/onboarding'
import { MAX_DAYS, MAX_PRIORITY } from '../../engine/planBuilder'
import { MUSCLE_LABELS, type Muscle, type Phase, type PlanDay } from '../../engine/types'
import { isInstalled, isIOS } from '../../lib/install'
import { BottomBar } from '../../ui/BottomBar'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { AcceptDisclaimer } from '../../ui/Disclaimer'
import { Chip } from '../../ui/Stepper'
import { PRIORITY, WEEK } from '../plan/options'
import { ImportFlow } from '../settings/ImportFlow'
import { SOLO, useTrainBlock } from '../coach/useTrainBlock'
import { CoachBanner } from '../coach/CoachBanner'
import { DraftPlan } from './DraftPlan'

const GOALS: [Phase | null, string][] = [['bulk', 'Ganar músculo'], ['cut', 'Bajar grasa'], ['maintain', 'Mantenerme'], [null, 'No sé todavía']]
const LEVELS: [Level, string, string][] = [
  ['new', 'Recién empiezo o vuelvo', 'Menos series por semana y ejercicios fáciles de aprender.'],
  ['trained', 'Ya vengo entrenando', 'Volumen habitual y básicos con barra, si tenés.'],
]
const GEAR: [Gear, string, string][] = [
  ['gym', 'Gimnasio completo', 'Máquinas, poleas, barras y mancuernas.'],
  ['barbell', 'Barra en casa', 'Barra, discos, banco, soporte y mancuernas.'],
  ['dumbbells', 'Solo mancuernas', 'Mancuernas y un banco.'],
]

type Step = 'welcome' | 'you' | 'where' | 'when' | 'plan'
const STEPS: Step[] = ['you', 'where', 'when', 'plan']

function Option({ active, title, hint, onClick }: { active: boolean; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={`w-full rounded-2xl p-4 text-left ring-1 ${active ? 'bg-accent/15 ring-accent' : 'bg-surface ring-line'}`}>
      <span className={`block font-semibold ${active ? 'text-accent' : ''}`}>{title}</span>
      <span className="block text-sm text-slate-400">{hint}</span>
    </button>
  )
}

/** Alta de quien instala la app sin datos (D-132): unas preguntas, un plan propuesto o armado a mano, y listo. No guarda nada hasta el final. */
export function OnboardingPage() {
  const link = useLink()
  const block = useTrainBlock()
  const [step, setStep] = useState<Step>('welcome')
  const [acceptedAt, setAcceptedAt] = useState<number | null>(null)
  const [goal, setGoal] = useState<Phase | null | undefined>(undefined)
  const [level, setLevel] = useState<Level | null>(null)
  const [gear, setGear] = useState<Gear | null>(null)
  const [weight, setWeight] = useState('')
  const [days, setDays] = useState<number[]>([1, 3, 5])
  const [priority, setPriority] = useState<Muscle[]>([])
  const [plan, setPlan] = useState<PlanDay[]>([])
  const [edited, setEdited] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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

  function makePlan(guided: boolean) {
    if (!gear || !level) return
    setPlan(guided ? starterPlan({ gear, level, weekdays: days, priority }) : blankPlan(days))
    setEdited(false)
    go('plan')
  }

  async function finish() {
    if (!gear || !level || busy) return
    setBusy(true)
    setError('')
    try {
      // Si sale bien, la app deja de estar vacía y esta pantalla se reemplaza sola por Hoy.
      const ok = await completeOnboarding(getDB(), { gear, level, phase: goal ?? null, weightText: weight, plan, acceptedAt }, toISODate(new Date()))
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
        {!link && SOLO && <p className="text-sm text-slate-400">Si entrenás por tu cuenta, tus datos quedan solo en este dispositivo.</p>}
        {block === 'no-link' ? <p className="text-sm text-slate-400">Para usar la app necesitás el código de tu entrenador o gimnasio.</p> : (
          <>
            <AcceptDisclaimer at={acceptedAt} onChange={setAcceptedAt} />
            <Button variant="primary" className="w-full" disabled={acceptedAt === null} onClick={() => go('you')}>Empezar</Button>
          </>
        )}
        <ImportFlow label="Ya tengo un backup" />
      </section>
    )
  }

  const weightOk = !weight.trim() || parseKg(weight) != null
  const ready = step === 'you' ? goal !== undefined && level !== null && weightOk : step === 'where' ? gear !== null : step === 'when' ? days.length > 0 : plan.every((d) => d.items.length > 0)

  return (
    <section className="space-y-4">
      <p className="eyebrow text-slate-400">Paso {STEPS.indexOf(step) + 1} de {STEPS.length}</p>

      {step === 'you' && (
        <>
          <h1 className="title text-3xl">Sobre vos</h1>
          <Card className="space-y-2">
            <p className="eyebrow text-slate-400">Qué buscás ahora</p>
            <div role="group" aria-label="Objetivo" className="flex flex-wrap gap-1.5">
              {GOALS.map(([g, label]) => <Chip key={label} active={goal === g} onClick={() => setGoal(g)}>{label}</Chip>)}
            </div>
          </Card>
          <div role="group" aria-label="Experiencia" className="space-y-2">
            {LEVELS.map(([l, title, hint]) => <Option key={l} active={level === l} title={title} hint={hint} onClick={() => setLevel(l)} />)}
          </div>
          <Card className="space-y-2">
            <label htmlFor="alta-peso" className="eyebrow block text-slate-400">Tu peso en kg (opcional)</label>
            <input id="alta-peso" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
            {!weightOk && <p role="alert" className="text-sm text-red-300">Poné un número entre 20 y 400, o dejalo vacío.</p>}
          </Card>
        </>
      )}

      {step === 'where' && (
        <>
          <h1 className="title text-3xl">Con qué entrenás</h1>
          <div role="group" aria-label="Equipo" className="space-y-2">
            {GEAR.map(([g, title, hint]) => <Option key={g} active={gear === g} title={title} hint={hint} onClick={() => setGear(g)} />)}
          </div>
        </>
      )}

      {step === 'when' && (
        <>
          <h1 className="title text-3xl">Cuándo y qué</h1>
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
        </>
      )}

      {step === 'plan' && gear && (
        <>
          <header className="space-y-1">
            <h1 className="title text-3xl">Tu plan</h1>
            <p className="text-sm text-slate-400">Tocá un ejercicio para cambiarlo o sacarlo. Es un punto de partida: cambiá lo que quieras.</p>
          </header>
          <DraftPlan plan={plan} exercises={starterExercises(gear)} onChange={(p) => { setPlan(p); setEdited(true) }} />
        </>
      )}

      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}

      <BottomBar>
        {step === 'when' ? (
          <div className="space-y-2">
            <Button variant="primary" className="w-full" disabled={!ready} onClick={() => makePlan(true)}>Proponeme un plan</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={back}>Atrás</Button>
              <Button disabled={!ready} onClick={() => makePlan(false)}>Lo armo yo</Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="ghost" onClick={back}>Atrás</Button>
            {step === 'plan'
              ? <Button variant="primary" disabled={!ready || busy} onClick={() => void finish()}>{ready ? 'Usar este plan' : 'Falta completar días'}</Button>
              : <Button variant="primary" disabled={!ready} onClick={() => go(step === 'you' ? 'where' : 'when')}>Siguiente</Button>}
          </div>
        )}
      </BottomBar>
    </section>
  )
}
