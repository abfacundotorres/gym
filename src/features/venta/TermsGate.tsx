import { useState } from 'react'
import { Button, Card } from '../../ui/Button'
import { toISODate } from '../../engine/dates'
import { APP_NAME, waLink, WHATSAPP } from '../../venta/config'
import { acceptanceText, newId, TERMS_VERSION } from '../../venta/license'
import { acceptTerms, useAcceptance } from '../../venta/store'
import { TermsToggle } from './TermsToggle'

/** Bienvenida y condiciones (C-09). Tapa toda la app hasta tocar "Sí, acepto": recién ahí empieza la prueba. */
/* Lo que se declara tiene que decir lo mismo que `acceptanceText`. */
export function TermsGate() {
  const [reading, setReading] = useState(false)
  const [fresh] = useState(newId)
  const id = useAcceptance()?.id ?? fresh
  const [name, setName] = useState('')
  const named = name.trim().length >= 3
  const accept = () => { acceptTerms(id); window.scrollTo(0, 0) }
  const show = (r: boolean) => { setReading(r); window.scrollTo(0, 0) }

  if (reading) {
    return (
      <section className="space-y-5">
        <h1 className="title text-3xl">Antes de empezar</h1>
        <TermsToggle big />
        <Card className="space-y-3 ring-accent">
          <p className="font-semibold">Al tocar "Sí, acepto" declarás que:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            <li>Sos mayor de 18 años.</li>
            <li>Aceptás los términos y condiciones.</li>
            <li>No tenés una lesión ni un problema de salud que te impida entrenar, o ya lo consultaste con un médico.</li>
            <li>Vas a consultar a un médico y a un entrenador antes de seguir cualquier plan. Los planes son sugerencias generales.</li>
            <li>Si algo te duele o te sentís mal, vas a parar y consultar.</li>
            <li>Cuidar tu salud es tu responsabilidad, y entrenás bajo tu responsabilidad.</li>
          </ul>
          {WHATSAPP && (
            <label className="block text-sm">Tu nombre y apellido
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} className="mt-1 h-12 w-full rounded-xl bg-bg px-3 text-base ring-1 ring-line" />
            </label>
          )}
          {WHATSAPP && named
            // Se acepta un instante después, para no sacar el link mientras el navegador lo está abriendo.
            ? <a href={waLink(acceptanceText({ app: APP_NAME, id, day: toISODate(new Date()), version: TERMS_VERSION, name }))} target="_blank" rel="noopener noreferrer" onClick={() => { setTimeout(accept, 0) }} className="flex min-h-13 items-center justify-center rounded-2xl bg-accent-solid px-4 font-bold text-on-accent">Sí, acepto</a>
            : <Button variant="primary" className="w-full" disabled={!!WHATSAPP} onClick={accept}>Sí, acepto</Button>}
          {WHATSAPP && <p className="text-xs text-slate-400">Se abre WhatsApp con el mensaje escrito: tocá enviar y volvé a la app.</p>}
          <Button variant="ghost" className="w-full" onClick={() => show(false)}>Volver</Button>
        </Card>
      </section>
    )
  }
  return (
    <section className="space-y-4">
      <p className="flex items-center gap-3">
        <img src="icons/icon.svg" alt="" className="size-16" />
        <span className="title text-4xl">{APP_NAME}</span>
      </p>
      <h1 className="title text-3xl">Bienvenido</h1>
      <p className="text-slate-300">Es un registro de lo que hacés en el gimnasio: anotás tus series, ves tu progreso y la app calcula una referencia para la próxima. Unas preguntas y elegís un plan; todo se puede cambiar después.</p>
      <p className="text-sm text-slate-400">Tus datos quedan solo en este dispositivo.</p>
      <Button variant="primary" className="w-full" onClick={() => show(true)}>Continuar</Button>
      <TermsToggle />
    </section>
  )
}
