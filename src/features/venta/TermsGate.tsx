import { useState } from 'react'
import { isInstalled, isIOS } from '../../lib/install'
import { Button, Card } from '../../ui/Button'
import { APP_NAME, priceText } from '../../venta/config'
import { TRIAL_DAYS } from '../../venta/license'
import { acceptTerms } from '../../venta/store'
import { LegalLinks } from './LegalLinks'
import { TermsText } from './TermsPage'

/** Bienvenida y condiciones (C-09). Tapa toda la app hasta tocar "Sí, acepto": recién ahí empieza la prueba. */
export function TermsGate() {
  const [reading, setReading] = useState(false)
  const show = (r: boolean) => { setReading(r); window.scrollTo(0, 0) }

  if (reading) {
    return (
      <section className="space-y-5">
        <header className="space-y-1">
          <h1 className="title text-3xl">Antes de empezar</h1>
          <p className="text-sm text-slate-400">Leé las condiciones. Sin aceptarlas no se puede usar la app ni empieza la prueba gratis.</p>
        </header>
        <TermsText />
        <Card className="space-y-3 ring-accent">
          <p className="font-semibold">Al tocar "Sí, acepto" declarás que:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            <li>Sos mayor de 18 años.</li>
            <li>Leíste y aceptás estas condiciones.</li>
            <li>Vas a consultar a un médico y a un entrenador antes de seguir cualquier plan, y entrenás bajo tu responsabilidad.</li>
          </ul>
          <Button variant="primary" className="w-full" onClick={() => { acceptTerms(); window.scrollTo(0, 0) }}>Sí, acepto</Button>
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
      <p className="rounded-xl bg-surface p-3 text-sm ring-1 ring-line">{TRIAL_DAYS} días gratis, sin registrarte ni dejar una tarjeta. Después, {priceText} por mes si querés seguir.</p>
      {!isInstalled() && (
        <p role="note" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
          {isIOS()
            ? 'Primero instalala: Compartir → Agregar a inicio, y abrila desde el ícono. En iPhone, lo que cargues acá en el navegador no pasa a la app instalada.'
            : 'Conviene instalarla: menú del navegador → Instalar app (o Agregar a la pantalla principal).'}
        </p>
      )}
      <p className="text-sm text-slate-400">Tus datos quedan solo en este dispositivo.</p>
      <Button variant="primary" className="w-full" onClick={() => show(true)}>Continuar</Button>
      <LegalLinks />
    </section>
  )
}
