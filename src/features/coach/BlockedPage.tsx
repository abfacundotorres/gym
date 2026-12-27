import { useState } from 'react'
import { Link } from 'react-router'
import type { Block } from '../../coach/access'
import { useLink } from '../../coach/link'
import { sync } from '../../coach/sync'
import { getDB } from '../../data/db'
import { Button, LINK_BUTTON } from '../../ui/Button'
import { UnpaidPage } from '../venta/UnpaidPage'

export function BlockedPage({ block }: { block: Block }) {
  return block === 'unpaid' ? <UnpaidPage /> : <CoachBlocked block={block} />
}

/** No se puede empezar una sesión (C-03). No dice por qué la cuenta no está activa: eso es entre el entrenador y quien se la da. */
function CoachBlocked({ block }: { block: Block }) {
  const name = useLink()?.trainerName
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function retry() {
    setBusy(true)
    const r = await sync(getDB())
    setMsg(r === 'offline' ? 'Seguís sin conexión.' : r === 'error' ? 'El servidor no respondió. Probá en un rato.' : 'Todavía no está activa.')
    setBusy(false)
  }
  return (
    <section className="space-y-4">
      <h1 className="title text-3xl">{block === 'offline' ? 'Conectate un momento' : 'Entrenamiento en pausa'}</h1>
      <p className="text-slate-300">
        {block === 'no-link' && 'Para entrenar necesitás el código de tu entrenador o gimnasio.'}
        {block === 'account' && `La cuenta de ${name} no está activa. Hablalo con tu entrenador o gimnasio: cuando la reactive, seguís donde estabas.`}
        {block === 'offline' && 'Hace varios días que la app no se conecta a internet. Con una conexión breve seguís entrenando.'}
      </p>
      {block === 'no-link'
        ? <Link to="/unirme" className={LINK_BUTTON}>Poner mi código</Link>
        : <Button variant="primary" className="w-full" disabled={busy} onClick={() => void retry()}>{busy ? 'Revisando…' : 'Volver a revisar'}</Button>}
      {msg && <p role="status" className="text-sm text-slate-400">{msg}</p>}
      <p className="text-sm text-slate-400">Tus datos son tuyos: podés ver tu historial y exportarlo.</p>
      <div className="grid grid-cols-2 gap-2">
        <Link to="/historial" className={LINK_BUTTON}>Historial</Link>
        <Link to="/ajustes" className={LINK_BUTTON}>Exportar</Link>
      </div>
    </section>
  )
}
