/** Aviso de responsabilidad (D-133). Si cambia el sentido del texto, subir DISCLAIMER_VERSION (en engine/types). */
const POINTS = [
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
