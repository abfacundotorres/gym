import { useState } from 'react'
import { copyText } from '../../lib/clipboard'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { isLink, PAY, priceText, SUBSCRIPTION, WHATSAPP } from '../../venta/config'
import { AUTO_TEXT, longDate, prettyId } from '../../venta/license'
import { activate, useAccess } from '../../venta/store'

const ERROR = {
  format: 'Ahí no hay un código completo. Pegá el mensaje entero, tal como te llegó.',
  invalid: 'Ese código no es para esta instalación. Fijate que el número de arriba sea el mismo que mandaste.',
  expired: 'Ese código ya venció.',
}

/** Pagar y poner el código. En iPhone el link del mensaje abre otro navegador: por eso siempre se puede pegar. */
export function PayBox({ initial = '' }: { initial?: string }) {
  const access = useAccess()
  const [text, setText] = useState(initial)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [picked, setAuto] = useState<boolean | null>(null)
  if (!access) return null
  // Las dos formas si están las dos cargadas; con una sola no se pregunta.
  const both = !!SUBSCRIPTION && !!PAY
  const auto = !!SUBSCRIPTION && (!PAY || (picked ?? access.auto))
  const subscribed = auto && access.auto
  const request = `Hola, quiero seguir usando la app. Mi número es ${prettyId(access.id)} y ${access.left > 0 ? 'me vence' : 'me venció'} el ${longDate(access.endsOn)}. ${auto ? `Ahora ${AUTO_TEXT}.` : 'Te mando el comprobante.'}`

  async function submit() {
    setBusy(true)
    const r = await activate(text, auto)
    setMsg('until' in r ? { ok: true, text: `Listo: activa hasta el ${longDate(r.until)}.` } : { ok: false, text: ERROR[r.error] })
    if ('until' in r) setText('')
    setBusy(false)
  }
  return (
    <Card className="space-y-4">
      <ol className="space-y-4 text-sm">
        <li className="space-y-2">
          <p className="font-semibold">1. {subscribed ? 'Tu pago' : 'Pagá'}</p>
          {both && (
            <div role="group" aria-label="Forma de pago" className="grid grid-cols-2 gap-2">
              <Chip active={!auto} onClick={() => setAuto(false)}>Mes a mes</Chip>
              <Chip active={auto} onClick={() => setAuto(true)}>Débito automático</Chip>
            </div>
          )}
          {auto ? (
            <>
              <p>{subscribed
                ? 'Mercado Pago lo debita solo: no pagues de nuevo. Cuando entra el pago te mandan el código nuevo.'
                : `Mercado Pago te debita ${priceText} por mes hasta que te des de baja, cuando quieras. Por cada pago te mandan un código.`}</p>
              <a href={SUBSCRIPTION} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>{subscribed ? 'Volver a suscribirme' : 'Suscribirme en Mercado Pago'}</a>
            </>
          ) : (
            <>
              <p>{priceText} por un mes. No se renueva solo ni guarda tu tarjeta.</p>
              {PAY && (isLink(PAY)
                ? <a href={PAY} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>Pagar con Mercado Pago</a>
                : <Button className="w-full" onClick={async () => setMsg({ ok: true, text: (await copyText(PAY)) ? 'Alias copiado.' : `El alias es ${PAY}.` })}>Copiar alias: {PAY}</Button>)}
            </>
          )}
        </li>
        <li className="space-y-2">
          <p><span className="font-semibold">2. Mandá tu número</span>{auto ? ' para pedir el código:' : ' con el comprobante:'}</p>
          <p data-testid="numero" className="digits rounded-xl bg-bg p-3 text-center text-3xl tracking-wider">{prettyId(access.id)}</p>
          {WHATSAPP
            ? <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(request)}`} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>Mandar por WhatsApp</a>
            : <Button className="w-full" onClick={async () => setMsg((await copyText(request)) ? { ok: true, text: 'Mensaje copiado.' } : { ok: false, text: 'No se pudo copiar: anotá el número.' })}>Copiar el mensaje</Button>}
        </li>
        <li className="space-y-2">
          <label className="block"><span className="font-semibold">3. Pegá el código</span> que te mandan (sirve el mensaje entero):
            <textarea value={text} onChange={(e) => { setText(e.target.value); setMsg(null) }} rows={3} autoCapitalize="off" autoComplete="off" spellCheck={false} className="mt-2 w-full rounded-xl bg-bg p-3 font-mono text-xs ring-1 ring-line" />
          </label>
          <Button variant="primary" className="w-full" disabled={!text.trim() || busy} onClick={() => void submit()}>Activar</Button>
        </li>
      </ol>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-accent' : 'text-red-300'}`}>{msg.text}</p>}
    </Card>
  )
}
