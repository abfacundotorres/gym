import { useState } from 'react'
import { getDB } from '../../data/db'
import { saveNutrition } from '../../data/settingsRepo'
import { weeklyRate, weeklySeries, type Bodyweight } from '../../engine/bodyweight'
import { addDays, formatDDMM, type ISODate } from '../../engine/dates'
import { num } from '../../engine/format'
import { ADAPT_DAYS, kcalAdjustment, proteinTarget } from '../../engine/nutrition'
import { PHASE_LABEL } from '../../engine/phase'
import type { Phase, Settings } from '../../engine/types'
import { Button, Card } from '../../ui/Button'

/** Comida según la fase (D-117): proteína por kg y ajuste de calorías según el ritmo real del peso. Pautas generales, no una prescripción. */
export function NutritionCard({ phase, entries, nutrition, today }: { phase: Phase; entries: Bodyweight[]; nutrition: Settings['nutrition']; today: ISODate }) {
  const db = getDB()
  const [text, setText] = useState('')
  const last = entries.at(-1)
  if (!last) return null
  const [pLo, pHi] = proteinTarget(last.kg, phase)

  // Con calorías anotadas, solo cuenta el peso desde una semana después del cambio.
  const from = nutrition ? addDays(nutrition.since, ADAPT_DAYS) : null
  const series = weeklySeries(from ? entries.filter((e) => e.date >= from) : entries)
  const rate = weeklyRate(series)
  const adj = rate == null ? null : kcalAdjustment(phase, rate, last.kg)
  const next = nutrition && adj ? nutrition.kcal + adj : null

  const kcal = Number(text.replace(',', '.'))
  const valid = Number.isFinite(kcal) && kcal >= 800 && kcal <= 10000

  return (
    <Card className="space-y-2">
      <p className="eyebrow text-slate-400">Comida · {PHASE_LABEL[phase]}</p>
      <p className="text-sm text-slate-300">
        Proteína: <span className="font-semibold text-slate-100">{pLo} a {pHi} g por día</span> ({num(last.kg)} kg).
      </p>
      {nutrition ? (
        <p className="text-sm text-slate-300">Hoy comés ~{nutrition.kcal} kcal por día (desde el {formatDDMM(nutrition.since)}).</p>
      ) : (
        <div className="flex items-end gap-2">
          <label className="block flex-1 text-sm">
            <span className="text-slate-400">Calorías que comés por día (promedio)</span>
            <input inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} placeholder="2800" className="mt-1 h-12 w-full rounded-xl bg-bg px-3 text-xl ring-1 ring-line" />
          </label>
          <Button disabled={!valid} onClick={() => void saveNutrition(db, kcal, today)}>Guardar</Button>
        </div>
      )}
      {rate == null ? (
        <p className="text-xs text-slate-400">
          {nutrition ? `Hacen falta 3 semanas de peso desde el ${formatDDMM(from!)} para ver si hay que ajustar.` : 'Con 3 semanas de peso aparece si hay que ajustar las calorías.'}
        </p>
      ) : adj === 0 ? (
        <p role="note" className="text-xs text-accent">Tu peso va al ritmo esperado para {PHASE_LABEL[phase]}: seguí igual.</p>
      ) : (
        <div role="note" className="space-y-2">
          <p className="text-xs text-amber-200">
            Para acercarte al ritmo de {PHASE_LABEL[phase]}: {adj! > 0 ? 'sumá' : 'restá'} ~{Math.abs(adj!)} kcal por día
            {next != null ? ` (de ${nutrition!.kcal} a ${next})` : ''}. Es una pauta general; mirá cómo responde el peso unas semanas.
          </p>
          {next != null && <Button className="w-full" onClick={() => void saveNutrition(db, next, today)}>Ya lo ajusté a {next} kcal</Button>}
        </div>
      )}
      {nutrition && (
        <button type="button" className="min-h-11 text-xs text-slate-400 underline" onClick={() => void saveNutrition(db, null, today)}>Borrar las calorías</button>
      )}
    </Card>
  )
}
