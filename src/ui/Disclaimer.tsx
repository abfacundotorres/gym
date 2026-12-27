import { VENTA } from '../venta/config'
import { Card } from './Button'

/** Aviso de responsabilidad (D-133). Si cambia el sentido del texto, subir DISCLAIMER_VERSION (en engine/types) y TERMS_VERSION (en venta/license). */
const POINTS = [
  ...(VENTA ? [
    'La app es un registro de lo que hacés. No hay un entrenador ni otro profesional del otro lado: los números que propone salen de una cuenta automática sobre lo que cargaste, y nadie los revisa.',
    'Los planes son sugeridos. Antes de empezar, consultá a un médico que evalúe tu estado de salud y revisalos con un entrenador. No entrenes sin esa supervisión.'] : []),
  'Los pesos, series, ejercicios, orden y fichas de técnica son sugerencias generales. Vos decidís qué hacer, cómo y cuánto: podés cambiar o ignorar todo.',
  'La app no te ve entrenar ni conoce tu salud. No reemplaza a un médico, a un profesional de la nutrición ni a un entrenador.',
  'Si tenés una lesión, una condición médica o estás embarazada, consultá antes de empezar. Si algo te duele o te sentís mal, pará.',
  'Entrenar con cargas tiene riesgos. Elegí pesos que controles y usá topes o alguien que te asista.',
]

export function Disclaimer() {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
      {POINTS.map((p) => <li key={p}>{p}</li>)}
    </ul>
  )
}

/** El aviso con su casilla: sin marcarla no se sigue. */
export function AcceptDisclaimer({ at, onChange }: { at: number | null; onChange: (at: number | null) => void }) {
  const on = at !== null
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Entrenás a tu criterio</h2>
      <Disclaimer />
      <button type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? null : Date.now())} className={`flex min-h-13 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium ring-1 ${on ? 'bg-accent/15 text-accent ring-accent' : 'bg-raised ring-line'}`}>
        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md ring-1 ring-current">{on ? '✓' : ''}</span>
        Soy mayor de 18, lo leí y entreno bajo mi responsabilidad
      </button>
    </Card>
  )
}
