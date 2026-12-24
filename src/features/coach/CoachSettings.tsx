import { useState } from 'react'
import { Link } from 'react-router'
import { errorText } from '../../coach/api'
import { useLink } from '../../coach/link'
import { disconnect, sync } from '../../coach/sync'
import { getDB } from '../../data/db'
import { formatTimestamp } from '../../lib/format'
import { Button, LINK_BUTTON } from '../../ui/Button'

const RESULT = { ok: 'Todo enviado.', offline: 'Sin conexión: se manda solo cuando vuelva internet.', revoked: 'Este celular ya no está conectado. Pedile otro código a tu entrenador.', none: '', error: 'No se pudo enviar. Probá de nuevo en un rato.' }

export function CoachSettings() {
  const link = useLink()
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function leave() {
    const text = link!.role === 'athlete'
      ? `¿Desconectarte de ${link!.trainerName}? Se borra del servidor lo que compartiste. En tu celular no se pierde nada, pero para seguir entrenando con la app vas a necesitar otro código.`
      : '¿Salir de tu cuenta en este dispositivo? Para volver a entrar vas a necesitar un código nuevo.'
    if (!confirm(text)) return
    setBusy(true)
    try { await disconnect(); setMsg('Listo, desconectado.') } catch (e) { setMsg(errorText(e)) }
    setBusy(false)
  }
  return (
    <div className="space-y-2">
      <h2 className="eyebrow text-slate-400">Entrenador</h2>
      {!link && <Link to="/unirme" className={LINK_BUTTON}>Conectar con un código</Link>}
      {link?.role === 'trainer' && <p className="text-sm">Entraste como {link.name}. <Link to="/alumnos" className="inline-flex min-h-11 items-center text-accent">Ver alumnos</Link></p>}
      {link?.role === 'athlete' && (
        <>
          <p className="text-sm">Conectado con {link.trainerName}.<span className="block text-slate-400">{link.lastSync ? `Último envío: ${formatTimestamp(link.lastSync)}` : 'Todavía no se envió nada.'}</span></p>
          <Button className="w-full" disabled={busy} onClick={async () => { setBusy(true); setMsg(RESULT[await sync(getDB())]); setBusy(false) }}>Enviar ahora</Button>
        </>
      )}
      {link && <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void leave()}>Desconectar</Button>}
      {msg && <p role="status" className="text-sm text-slate-400">{msg}</p>}
    </div>
  )
}
