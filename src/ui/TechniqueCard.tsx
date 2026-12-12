import { useState } from 'react'
import { guideFor } from '../engine/exerciseGuide'
import type { Exercise } from '../engine/types'

/** Técnica del ejercicio (D-119), plegada por defecto para no ocupar la pantalla de la serie. */
export function TechniqueCard({ ex }: { ex: Pick<Exercise, 'family' | 'cardio'> }) {
  const [open, setOpen] = useState(false)
  const g = guideFor(ex)
  if (!g) return null
  return (
    <div className="rounded-2xl bg-surface ring-1 ring-line">
      <button type="button" aria-expanded={open} className="flex min-h-11 w-full items-center justify-between px-3.5 text-left text-sm font-medium text-slate-200" onClick={() => setOpen(!open)}>
        <span>Técnica</span>
        <span aria-hidden="true" className="text-slate-400">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="space-y-2.5 px-3.5 pb-3.5 text-sm text-slate-300">
          <ul className="list-disc space-y-1 pl-4">{g.cues.map((c) => <li key={c}>{c}</li>)}</ul>
          <div>
            <p className="eyebrow text-slate-400">Errores comunes</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">{g.mistakes.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <p><span className="text-slate-400">Lo tendrías que sentir en: </span>{g.feel}</p>
          <p><span className="text-slate-400">Si molesta: </span>{g.ifBothers}</p>
          <p className="text-xs text-slate-400">Pautas generales, no reemplazan a un entrenador. Si algo duele (no solo arde), pará.</p>
        </div>
      )}
    </div>
  )
}
