import { useState } from 'react'
import { Link } from 'react-router'
import { copyText } from '../../lib/clipboard'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { SUBSCRIPTION, WHATSAPP } from '../../venta/config'
import { newId, prettyId, REQUEST_TITLE, type CancelKind } from '../../venta/license'
import { useAccess } from '../../venta/store'

/** Pedir la baja o el arrepentimiento (C-07). No corta el uso en este celular: lo pagado sigue hasta su fecha. */
/* Sin condiciones aceptadas todavía no hay número: el pedido se puede mandar igual. */
export function CancelPage({ kind }: { kind: CancelKind }) {
  const access = useAccess()
  const [ref] = useState(() => newId().slice(0, 6))
  const [msg, setMsg] = useState('')
  const baja = kind === 'baja'
  const text = `${REQUEST_TITLE[kind]}\nPedido: P-${ref}\n${baja ? 'Quiero dar de baja el servicio y que no se me cobre más.' : 'Me arrepiento de la contratación y pido la devolución del dinero.'}${access ? `\nMi número es ${prettyId(access.id)}.` : ''}`
  return (
    <section className="space-y-4">
      <Link to="/" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Volver</Link>
      <h1 className="title text-3xl">{baja ? 'Baja de servicio' : 'Arrepentimiento'}</h1>
      <p className="text-sm text-slate-300">
        {baja
          ? 'Mandá este pedido y se frena el débito automático. Si pagás a mano no hace falta: no se te cobra nada más.'
          : 'Tenés 10 días corridos desde que pagaste para pedir que te devuelvan el dinero, sin dar explicaciones.'}
      </p>
      <Card className="space-y-3">
        <p data-testid="pedido" className="whitespace-pre-wrap rounded-xl bg-bg p-3 text-sm">{text}</p>
        {WHATSAPP
          ? <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>Mandar por WhatsApp</a>
          : <Button className="w-full" onClick={async () => setMsg((await copyText(text)) ? 'Pedido copiado.' : 'No se pudo copiar: mantené apretado el texto.')}>Copiar el pedido</Button>}
        <p className="text-xs text-slate-400">Te tienen que confirmar el pedido P-{ref} por el mismo medio dentro de las 24 horas.</p>
        {msg && <p role="status" className="text-sm text-accent">{msg}</p>}
      </Card>
      {SUBSCRIPTION && <p className="text-sm text-slate-400">También podés cancelar el débito vos, desde las suscripciones o débitos automáticos de tu cuenta de Mercado Pago.</p>}
      <p className="text-sm text-slate-400">Tus datos no se borran: seguís viendo tu historial y podés exportarlo.</p>
    </section>
  )
}
