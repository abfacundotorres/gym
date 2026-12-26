import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { getSettings } from '../../data/backup'
import { saveBodyweight } from '../../data/bodyweightRepo'
import { getDB } from '../../data/db'
import { setMesocyclePhase } from '../../data/planRepo'
import { saveBodyProfile, saveNutrition } from '../../data/settingsRepo'
import { parseKg, weeklyRate, weeklySeries } from '../../engine/bodyweight'
import { addDays, daysBetween, formatDDMM, toISODate } from '../../engine/dates'
import { num } from '../../engine/format'
import { ACTIVITY, bmi, BMI_TEXT, bmiBand, estimatedSpend, FOODS, GOAL_PHASE, GOAL_RULE, goalsFor, kcalFloor, macrosFor, measuredSpend, MIN_AGE, NUTRI_LABEL, parseHeight, restingKcal, startingGoal, usualWeight, type NutriGoal } from '../../engine/macros'
import { ADAPT_DAYS } from '../../engine/nutrition'
import { PHASE_HINT, PHASE_LABEL } from '../../engine/phase'
import type { BodyProfile } from '../../engine/types'
import { Button, Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

const SEX: [BodyProfile['sex'], string][] = [['m', 'Hombre'], ['f', 'Mujer'], [undefined, 'Prefiero no decirlo']]
const INPUT = 'mt-1 h-12 w-full rounded-xl bg-bg px-3 text-xl ring-1 ring-line'

/** Altura, peso y objetivo → calorías y macros de partida (D-139). */
export function MacrosPage() {
  const db = getDB()
  const today = toISODate(new Date())
  const data = useLiveQuery(async () => ({
    entries: await db.bodyweights.orderBy('date').toArray(),
    settings: await getSettings(db),
    meso: await db.mesocycles.where('status').equals('active').first(),
    days: await db.planDays.count(),
  }))
  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState<NutriGoal | null>(null)
  const [msg, setMsg] = useState('')
  if (!data) return null
  const { body, nutrition } = data.settings
  const last = data.entries.at(-1)
  const age = body ? Number(today.slice(0, 4)) - body.birthYear : 0

  const header = (
    <>
      <Link to="/peso" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Peso</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Comida y macros</h1>
        <p className="text-xs text-slate-400">Un punto de partida según tu cuerpo y tu objetivo. No es una dieta.</p>
      </header>
    </>
  )
  if (!body || !last || editing) {
    return <section className="space-y-4">{header}<ProfileForm key={last?.id} body={body} kg={last?.kg} today={today} onDone={() => setEditing(false)} onCancel={body && last ? () => setEditing(false) : undefined} /></section>
  }

  const value = bmi(last.kg, body.heightCm)
  const [wLo, wHi] = usualWeight(body.heightCm)
  const estimate = estimatedSpend(last.kg, body, age, data.days)
  // Con lo que comés anotado y 3 semanas de peso desde una semana después, el gasto sale de tus datos.
  const rate = nutrition ? weeklyRate(weeklySeries(data.entries.filter((e) => e.date >= addDays(nutrition.since, ADAPT_DAYS)))) : null
  const measured = nutrition && rate != null ? measuredSpend(nutrition.kcal, rate, estimate) : null
  const spend = measured ?? estimate
  const goals = goalsFor(value)
  const goal = picked && goals.includes(picked) ? picked : startingGoal(data.meso?.phase, value)
  const m = macrosFor(goal, { kg: last.kg, heightCm: body.heightCm, spend, floor: kcalFloor(restingKcal(last.kg, body, age), body.sex) })
  const meso = data.meso
  const phase = GOAL_PHASE[goal]
  const old = daysBetween(last.date, today)

  async function follow() {
    if (nutrition && nutrition.kcal !== m.kcal && !confirm(`Tenés anotadas ${nutrition.kcal} kcal por día. ¿Cambiarlas a ${m.kcal} desde hoy?`)) return
    await saveNutrition(db, m.kcal, today)
    setMsg(`Anotado: ${m.kcal} kcal por día desde hoy. Pesate una vez por semana y en un mes la app te dice si hay que ajustar.`)
  }

  return (
    <section className="space-y-4">
      {header}
      <Card className="space-y-2">
        <p className="eyebrow text-slate-400">Tu punto de partida</p>
        <p className="digits text-3xl">{num(last.kg)} kg <span className="text-slate-400">·</span> {num(body.heightCm / 100)} m</p>
        <p className="text-sm">IMC {num(Math.round(value * 10) / 10)}. <span className="text-slate-300">{BMI_TEXT[bmiBand(value)]}</span></p>
        <p className="text-xs text-slate-400">Rango habitual para tu altura: {wLo} a {wHi} kg.</p>
        {old > 30 && <p className="text-xs text-amber-300">Tu último peso es del {formatDDMM(last.date)}: actualizalo.</p>}
        <Button className="w-full" onClick={() => { setMsg(''); setEditing(true) }}>Cambiar mis datos</Button>
      </Card>

      {age < MIN_AGE ? (
        <p role="note" className="rounded-2xl bg-surface p-4 text-sm">Para menores de {MIN_AGE} no sugiero calorías ni macros: consultalo con un pediatra o nutricionista.</p>
      ) : (
        <>
          <Card className="space-y-3">
            <p className="eyebrow text-slate-400">Tu objetivo</p>
            <div role="group" aria-label="Objetivo" className="flex flex-wrap gap-1.5">
              {goals.map((g) => <Chip key={g} active={g === goal} onClick={() => { setPicked(g); setMsg('') }}>{NUTRI_LABEL[g]}</Chip>)}
            </div>
            <p className="text-sm text-slate-300">{GOAL_RULE[goal].hint}</p>
            {goals.length < 4 && <p className="text-xs text-amber-300">Con tu peso y altura no propongo comer menos de lo que gastás.</p>}
          </Card>

          <section aria-label="Macros por día" className="space-y-3 rounded-2xl bg-gradient-to-br from-accent/15 to-surface p-4 ring-1 ring-accent/40">
            <p className="eyebrow text-accent">Por día · {NUTRI_LABEL[goal]}</p>
            <p className="digits text-5xl">{m.kcal}<span className="text-xl text-slate-400"> kcal</span></p>
            <dl className="grid grid-cols-3 gap-2">
              {([['Proteína', m.protein, 4], ['Carbos', m.carbs, 4], ['Grasas', m.fat, 9]] as const).map(([label, g, k]) => (
                <div key={label} className="rounded-xl bg-bg/60 p-2.5">
                  <dt className="text-xs text-slate-400">{label}</dt>
                  <dd className="digits text-2xl">{g} g</dd>
                  <dd className="text-xs text-slate-400">{Math.round((g * k * 100) / m.kcal)} %</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-slate-300">En 4 comidas, unos {Math.round(m.protein / 4)} g de proteína en cada una. Fibra: unos {m.fiber} g.</p>
            {m.floored && <p className="text-xs text-amber-300">El recorte quedó más chico: no bajo de {m.kcal} kcal sin un profesional.</p>}
            <p className="text-xs text-slate-400">
              {measured != null
                ? `Gastás unas ${Math.round(measured / 50) * 50} kcal por día, según lo que anotaste que comés y cómo se movió tu peso.`
                : `Gastás unas ${Math.round(estimate / 50) * 50} kcal por día según la fórmula, con ${data.days} ${data.days === 1 ? 'día' : 'días'} de entrenamiento. Puede errar 10 % o más: lo que manda es tu peso.`}
            </p>
            <Button variant="primary" className="w-full" disabled={nutrition?.kcal === m.kcal} onClick={() => void follow()}>{nutrition?.kcal === m.kcal ? 'Ya lo estás siguiendo' : 'Empezar a comer esto'}</Button>
            {msg && <p role="status" className="text-sm text-accent">{msg}</p>}
          </section>

          {meso && meso.phase !== phase && (
            <section aria-label="Fase del bloque" className="space-y-2 rounded-2xl bg-surface p-4 ring-1 ring-line">
              <p className="text-sm">{meso.phase ? `Tu bloque está en ${PHASE_LABEL[meso.phase]}` : 'Tu bloque no tiene fase'}; para {NUTRI_LABEL[goal].toLowerCase()} va {PHASE_LABEL[phase]}.</p>
              <p className="text-xs text-slate-400">El ajuste semanal de calorías sigue a la fase del bloque: si no coinciden, te va a llevar para otro lado.{phase === 'cut' ? ` En Cut: ${PHASE_HINT.cut}` : ''}</p>
              <Button className="w-full" onClick={() => void setMesocyclePhase(db, meso.id, phase)}>Pasar el bloque a {PHASE_LABEL[phase]}</Button>
            </section>
          )}

          <Card className="space-y-3">
            <p className="eyebrow text-slate-400">Todos los objetivos</p>
            <table className="w-full text-sm tabular-nums">
              <thead><tr className="text-left text-xs text-slate-400"><th className="pb-1 font-medium">Por día</th><th className="pb-1 text-right font-medium">kcal</th><th className="pb-1 text-right font-medium">Prot.</th><th className="pb-1 text-right font-medium">Carb.</th><th className="pb-1 text-right font-medium">Gras.</th></tr></thead>
              <tbody>
                {goals.map((g) => {
                  const x = macrosFor(g, { kg: last.kg, heightCm: body.heightCm, spend, floor: kcalFloor(restingKcal(last.kg, body, age), body.sex) })
                  return <tr key={g} className={`border-t border-line ${g === goal ? 'font-semibold text-accent' : ''}`}><th scope="row" className="py-2 pr-1 text-left font-inherit">{NUTRI_LABEL[g]}</th><td className="text-right">{x.kcal}</td><td className="text-right">{x.protein}</td><td className="text-right">{x.carbs}</td><td className="text-right">{x.fat}</td></tr>
                })}
              </tbody>
            </table>
          </Card>

          <details className="rounded-2xl bg-surface p-4 ring-1 ring-line">
            <summary className="-m-4 flex min-h-13 cursor-pointer items-center p-4 text-sm font-medium">De dónde sacarlos</summary>
            <div className="space-y-3 pt-4">
              {FOODS.map((f) => (
                <div key={f.title}>
                  <p className="eyebrow text-slate-400">{f.title}</p>
                  <ul className="text-sm">{f.items.map(([food, g]) => <li key={food} className="flex justify-between gap-3 py-1"><span>{food}</span><span className="shrink-0 tabular-nums text-slate-300">{g}</span></li>)}</ul>
                </div>
              ))}
              <p className="text-xs text-slate-400">Valores aproximados; mirá la etiqueta si la tenés.</p>
            </div>
          </details>
        </>
      )}
      <p className="text-xs text-slate-400">Pautas generales para adultos sanos. No las uses si estás embarazada o amamantando, si tenés diabetes, un problema renal u otra condición, o si tuviste un trastorno alimentario: consultá con un profesional.</p>
    </section>
  )
}

function ProfileForm({ body, kg, today, onDone, onCancel }: { body?: BodyProfile; kg?: number; today: string; onDone: () => void; onCancel?: () => void }) {
  const [height, setHeight] = useState(body ? String(body.heightCm) : '')
  const [weight, setWeight] = useState(kg != null ? num(kg) : '')
  const [year, setYear] = useState(body ? String(body.birthYear) : '')
  const [sex, setSex] = useState<BodyProfile['sex'] | null>(body ? body.sex : null)
  const [activity, setActivity] = useState<BodyProfile['activity'] | null>(body?.activity ?? null)
  const [error, setError] = useState('')
  const now = Number(today.slice(0, 4))
  const cm = parseHeight(height)
  const w = parseKg(weight)
  const born = /^\d{4}$/.test(year.trim()) ? Number(year) : NaN
  const bornOk = born >= now - 100 && born <= now - 10
  const ready = cm != null && w != null && bornOk && sex !== null && activity !== null

  async function save() {
    if (!ready) return
    try {
      await saveBodyProfile(getDB(), { heightCm: cm, birthYear: born, activity, ...(sex ? { sex } : {}) })
      if (w !== kg) await saveBodyweight(getDB(), today, weight)
      onDone()
    } catch {
      setError('No se pudo guardar. Probá de nuevo.')
    }
  }
  const bad = (text: string, ok: boolean, hint: string) => text.trim() !== '' && !ok && <span className="mt-1 block text-xs text-red-300">{hint}</span>

  return (
    <Card className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm"><span className="text-slate-400">Altura (cm)</span>
          <input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="178" className={INPUT} />{height.trim().length > 2 && bad(height, cm != null, 'Entre 120 y 230 cm.')}</label>
        <label className="block text-sm"><span className="text-slate-400">Peso (kg)</span>
          <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="82,4" className={INPUT} />{weight.trim().length > 1 && bad(weight, w != null, 'Entre 20 y 400 kg.')}</label>
      </div>
      <label className="block text-sm"><span className="text-slate-400">Año de nacimiento</span>
        <input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} placeholder="1995" className={INPUT} />{year.trim().length > 3 && bad(year, bornOk, 'Revisá el año.')}</label>
      <div className="space-y-2">
        <p className="text-sm text-slate-400">Sexo (cambia la fórmula del gasto)</p>
        <div role="group" aria-label="Sexo" className="flex flex-wrap gap-1.5">{SEX.map(([v, label]) => <Chip key={label} active={sex === v} onClick={() => setSex(v)}>{label}</Chip>)}</div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-slate-400">Tu día, sin contar el entrenamiento</p>
        <div role="group" aria-label="Actividad" className="flex flex-wrap gap-1.5">
          {(Object.keys(ACTIVITY) as BodyProfile['activity'][]).map((a) => <Chip key={a} active={activity === a} onClick={() => setActivity(a)}>{ACTIVITY[a].label}</Chip>)}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <Button variant="primary" className="w-full" disabled={!ready} onClick={() => void save()}>Ver mis macros</Button>
      {onCancel && <Button variant="ghost" className="w-full" onClick={onCancel}>Cancelar</Button>}
      <p className="text-xs text-slate-400">Queda solo en este dispositivo y en tus backups.</p>
    </Card>
  )
}
