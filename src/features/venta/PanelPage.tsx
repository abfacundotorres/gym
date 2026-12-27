import { useState } from 'react'
import { daysBetween, toISODate, type ISODate } from '../../engine/dates'
import { copyText } from '../../lib/clipboard'
import { downloadText } from '../../lib/download'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'
import { PRICE, PUBLIC_KEY } from '../../venta/config'
import { AUTO_TEXT, findCancel, findDate, findId, longDate, newKeys, paidUntil, prettyId, signCode } from '../../venta/license'
import { parsePanel, readPanel, savePanel, withIssued, type Panel } from '../../venta/panel'

const MONTHS = [1, 2, 3, 6]

/** Panel de quien cobra (`/panel`, sin link desde la app). Abrirlo no da acceso a nada: los códigos salen de la clave privada de cada panel. */
export function PanelPage() {
  const [panel, setPanel] = useState<Panel | null>(readPanel)
  const [text, setText] = useState('')
  const [alias, setAlias] = useState('')
  const [months, setMonths] = useState(1)
  const [out, setOut] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const today = toISODate(new Date())

  const save = (p: Panel) => { savePanel(p); setPanel(p) }
  const copy = async (t: string, ok: string) => setMsg((await copyText(t)) ? ok : 'No se pudo copiar. Mantené apretado el texto para copiarlo.')
  async function create() {
    const p = parsePanel(JSON.stringify({ format: 'gym-panel', ...(await newKeys()), issued: [] }))
    if (!p) return setMsg('No se pudo crear la clave en este navegador.')
    save(p)
    setMsg('Clave creada. Guardá la copia ahora.')
  }
  async function restore(file: File | undefined) {
    const p = parsePanel((await file?.text()) ?? null)
    if (!p) return setMsg('Ese archivo no es una copia del panel.')
    if (panel && !confirm('Se reemplaza el panel de este dispositivo por el del archivo. ¿Seguir?')) return
    save(p)
    setMsg('Panel recuperado.')
  }
  const file = (
    <label className={`${LINK_BUTTON} cursor-pointer`}>Recuperar una copia
      <input type="file" accept=".json,application/json,text/plain" className="sr-only" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} />
    </label>
  )

  if (!panel) return (
    <section className="space-y-4">
      <h1 className="title text-3xl">Panel de cobro</h1>
      <p className="text-sm text-slate-300">Acá se generan los códigos de quienes pagaron. Usalo siempre en el mismo dispositivo.</p>
      <Button variant="primary" className="w-full" onClick={() => void create()}>Crear mi clave</Button>
      {file}
      {msg && <p role="status" className="text-sm text-amber-200">{msg}</p>}
    </section>
  )

  const id = findId(text)
  const before = panel.issued.find((x) => x.id === id)
  const cancel = findCancel(text)
  const auto = text.includes(AUTO_TEXT) || (!findDate(text) && !!before?.auto)
  const until = paidUntil(today, months, { endsOn: findDate(text), issued: before?.until ?? null })
  async function issue() {
    if (!id || !panel) return
    const code = await signCode(panel.privateKey as JsonWebKey, id, until)
    save(withIssued(panel, { id, alias: alias.trim() || before?.alias || '', until, on: today, ...(auto && { auto }) }))
    const url = `${location.origin}${location.pathname}#/activar/${code}`
    setOut(`Listo, tenés la app hasta el ${longDate(until)}. Copiá este mensaje entero, y en la app andá a Ajustes → Tu acceso, pegalo y tocá Activar.\n\n${url}`)
    setText(''); setAlias(''); setMonths(1); setMsg('')
  }
  function answerCancel() {
    if (!cancel || !panel) return
    if (before) { const { auto: _a, ...rest } = before; save(withIssued(panel, rest)) }
    setOut(cancel.kind === 'baja'
      ? `Recibí tu pedido de baja${cancel.ref ? ` ${cancel.ref}` : ''}. Queda hecha: no se te cobra más.${before && before.until >= today ? ` Podés usar la app hasta el ${longDate(before.until)}.` : ''}`
      : `Recibí tu pedido de arrepentimiento${cancel.ref ? ` ${cancel.ref}` : ''}. Te devuelvo el dinero por el mismo medio con el que pagaste.`)
    setText(''); setMsg('')
  }
  const state = (u: ISODate) => { const d = daysBetween(today, u); return d < 0 ? `venció hace ${-d} d` : d === 0 ? 'vence hoy' : `quedan ${d} d` }
  const active = panel.issued.filter((x) => x.until >= today).length

  return (
    <section className="space-y-4">
      <header className="space-y-1">
        <h1 className="title text-3xl">Panel de cobro</h1>
        <p className="text-sm text-slate-400">{active} al día · ${(active * PRICE).toLocaleString('es-AR')} por mes si renuevan todos</p>
      </header>
      {panel.publicKey !== PUBLIC_KEY && (
        <div role="alert" className="space-y-2 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
          <p>{PUBLIC_KEY ? 'La app publicada usa otra clave: los códigos de este panel no van a servir.' : 'Falta un paso: cargá esta clave pública como VITE_CLAVE donde publicás la app y volvé a publicar. Hasta entonces los códigos no sirven.'}</p>
          <p data-testid="clave" className="break-all font-mono text-xs">{panel.publicKey}</p>
          <Button className="w-full" onClick={() => void copy(panel.publicKey, 'Clave pública copiada.')}>Copiar clave pública</Button>
        </div>
      )}
      <Card className="space-y-3">
        <label className="block text-sm">Pegá el mensaje o el número
          <textarea value={text} onChange={(e) => { setText(e.target.value); setOut(null) }} rows={3} className="mt-1 w-full rounded-xl bg-bg p-3 ring-1 ring-line" />
        </label>
        {cancel && (
          <div className="space-y-2">
            <p role="note" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
              {cancel.kind === 'baja' ? 'Pide la baja. Primero cancelá su suscripción en Mercado Pago' : 'Se arrepintió. Primero devolvele el pago en Mercado Pago (si fue hace 10 días o menos) y cancelá la suscripción si tiene'}, y contestale dentro de las 24 horas.
            </p>
            <Button variant="primary" className="w-full" onClick={answerCancel}>Ya lo hice: armar la respuesta</Button>
          </div>
        )}
        {!cancel && text.trim() && !id && <p className="text-sm text-red-300">No encuentro el número (tiene esta forma: AB12-CD34).</p>}
        {id && !cancel && (
          <>
            <p className="text-sm text-amber-200">Antes, fijate en Mercado Pago que {auto ? 'haya entrado el débito de este mes' : 'la plata haya entrado'}. El comprobante solo no alcanza.</p>
            <p className="text-sm">Número <span className="digits text-lg">{prettyId(id)}</span>{before && <span className="text-slate-400"> · {before.alias || 'ya le diste un código'}, {state(before.until)}</span>}</p>
            <label className="block text-sm">Apodo, para acordarte (opcional)
              <input value={alias} maxLength={40} onChange={(e) => setAlias(e.target.value)} placeholder={before?.alias} className="mt-1 h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
            </label>
            <div role="group" aria-label="Meses" className="flex flex-wrap gap-1.5">{MONTHS.map((n) => <Chip key={n} active={months === n} onClick={() => setMonths(n)}>{n === 1 ? '1 mes' : `${n} meses`}</Chip>)}</div>
            <Button variant="primary" className="w-full" onClick={() => void issue()}>Crear código hasta el {longDate(until)}</Button>
          </>
        )}
        {out && (
          <div className="space-y-2">
            <p data-testid="mensaje" className="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl bg-bg p-3 text-xs">{out}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => void copy(out, 'Mensaje copiado.')}>Copiar</Button>
              <a href={`https://wa.me/?text=${encodeURIComponent(out)}`} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>WhatsApp</a>
            </div>
          </div>
        )}
      </Card>
      {msg && <p role="status" className="text-sm text-accent">{msg}</p>}
      {panel.issued.length > 0 && (
        <ul aria-label="Códigos dados" className="space-y-1.5">
          {panel.issued.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => { setText(prettyId(x.id)); setOut(null); window.scrollTo(0, 0) }} className="flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl bg-surface px-3.5 text-left text-sm">
                <span className="min-w-0 truncate">{x.alias || prettyId(x.id)}{x.auto && <span className="text-slate-400"> · débito</span>}</span>
                <span className={`shrink-0 ${x.until < today ? 'text-red-300' : 'text-slate-400'}`}>{longDate(x.until)} · {state(x.until)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Card className="space-y-2">
        <p className="text-sm">Guardá una copia fuera del celular después de cada cobro. <span className="text-slate-400">Si perdés la clave, hay que crear otra y darles códigos nuevos a todos. No se la pases a nadie: con ella se hacen códigos gratis.</span></p>
        <Button className="w-full" onClick={() => downloadText(`gym-panel-${today}.json`, JSON.stringify(panel, null, 1), 'application/json')}>Guardar copia</Button>
        {file}
      </Card>
    </section>
  )
}
