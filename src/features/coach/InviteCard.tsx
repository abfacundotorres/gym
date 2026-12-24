import { useState } from 'react'
import { prettyCode } from '../../coach/code'
import type { CodeResponse } from '../../coach/protocol'
import { copyText } from '../../lib/clipboard'
import { formatDDMM, toISODate } from '../../engine/dates'
import { Button, Card } from '../../ui/Button'

export function InviteCard({ name, invite }: { name: string; invite: CodeResponse }) {
  const [msg, setMsg] = useState('')
  const url = `${location.origin}${location.pathname}#/unirme/${invite.code}`
  const text = `Hola ${name}! Instalá la app y conectate conmigo: ${url}\nSi te pide el código: ${prettyCode(invite.code)}`
  async function send() {
    if (navigator.share) {
      try { await navigator.share({ text }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    setMsg((await copyText(text)) ? 'Invitación copiada.' : 'No se pudo copiar: pasale el código.')
  }
  return (
    <Card className="space-y-2 ring-accent">
      <h2 className="font-semibold">Invitación para {name}</h2>
      <p className="digits text-2xl" data-testid="codigo">{prettyCode(invite.code)}</p>
      <p className="text-xs text-slate-400">Sirve una vez, para un celular, hasta el {formatDDMM(toISODate(new Date(invite.expiresAt)))}. No lo vas a volver a ver, pero podés generar otro.</p>
      <Button variant="primary" className="w-full" onClick={() => void send()}>Mandar invitación</Button>
      {msg && <p role="status" className="text-sm text-slate-400">{msg}</p>}
    </Card>
  )
}
