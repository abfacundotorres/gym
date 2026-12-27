import { useState } from 'react'
import { copyText } from '../../lib/clipboard'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { isLink, PAY, priceText, WHATSAPP } from '../../venta/config'
import { longDate, prettyId } from '../../venta/license'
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
  if (!access) return null
  const request = `Hola, quiero seguir usando la app. Mi número es ${prettyId(access.id)} y ${access.left > 0 ? 'me vence' : 'me venció'} el ${longDate(access.endsOn)}. Te mando el comprobante.`

  async function submit() {
    setBusy(true)
    const r = await activate(text)
    setMsg('until' in r ? { ok: true, text: `Listo: activa hasta el ${longDate(r.until)}.` } : { ok: false, text: ERROR[r.error] })
    if ('until' in r) setText('')
    setBusy(false)
  }
  return (
    <Card className="space-y-4">
      <ol className="space-y-4 text-sm">
        <li className="space-y-2">
          <p><span className="font-semibold">1. Pagá {priceText}</span> por un mes. No se renueva solo ni guarda tu tarjeta.</p>
          {PAY && (isLink(PAY)
            ? <a href={PAY} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>Pagar con Mercado Pago</a>
            : <Button className="w-full" onClick={async () => setMsg({ ok: true, text: (await copyText(PAY)) ? 'Alias copiado.' : `El alias es ${PAY}.` })}>Copiar alias: {PAY}</Button>)}
        </li>
        <li className="space-y-2">
          <p><span className="font-semibold">2. Mandá tu número</span> con el comprobante:</p>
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
