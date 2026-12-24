import { useState } from 'react'
import { Link } from 'react-router'
import { api, errorText } from '../../coach/api'
import { useLink } from '../../coach/link'
import type { AthleteRow, AthletesResponse, CodeResponse } from '../../coach/protocol'
import { formatDDMM, toISODate } from '../../engine/dates'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { InviteCard } from './InviteCard'
import { useRemote } from './useRemote'

const ddmm = (ms: number) => formatDDMM(toISODate(new Date(ms)))

function status(a: AthleteRow): string {
  if (!a.connected) return a.lastSeen ? 'Desconectado' : 'Falta que se conecte'
  const last = a.lastDate ? `Último: ${formatDDMM(a.lastDate)} · ${a.week} en 7 días` : 'Sin sesiones todavía'
  const plan = a.planVersion === 0 ? 'sin plan' : a.planApplied < a.planVersion ? 'plan nuevo sin usar' : null
  return plan ? `${last} · ${plan}` : last
}

/** Lista de alumnos del entrenador (C-02). */
export function AthletesPage() {
  const link = useLink()
  const { data, error, reload } = useRemote<AthletesResponse>('athletes')
  const [name, setName] = useState('')
  const [invite, setInvite] = useState<{ name: string; code: CodeResponse } | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  if (link?.role !== 'trainer') return <section className="space-y-4"><h1 className="title text-3xl">Alumnos</h1><p className="text-slate-300">Esta parte es para entrenadores.</p><Link to="/unirme" className={LINK_BUTTON}>Entrar con mi código</Link></section>

  async function add() {
    setBusy(true)
    setMsg('')
    try {
      const code = await api<CodeResponse>('athletes', { method: 'POST', body: { name: name.trim() } })
      setInvite({ name: name.trim(), code })
      setName('')
      reload()
    } catch (e) { setMsg(errorText(e)) }
    setBusy(false)
  }

  return (
    <section className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="title text-3xl">Alumnos</h1>
        {data && <span className="digits text-sm text-slate-400">{data.athletes.length} de {data.maxAthletes}</span>}
      </header>
      {error && <Card className="space-y-2"><p role="alert" className="text-sm text-red-300">{error}</p><Button className="w-full" onClick={reload}>Reintentar</Button></Card>}
      {data?.overdue && <p role="alert" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">Tu cuenta venció el {ddmm(data.overdue.since)}. Si no se regulariza, desde el {ddmm(data.overdue.cutoff + 1)} no vas a poder entrar y tus alumnos no van a poder empezar sesiones.</p>}
      {invite && <InviteCard key={invite.code.code} name={invite.name} invite={invite.code} />}
      {data && (
        <ul className="space-y-2" aria-label="Alumnos">
          {data.athletes.map((a) => (
            <li key={a.id}>
              <Link to={`/alumnos/${a.id}`} className="block rounded-2xl bg-surface p-4 ring-1 ring-line">
                <span className="flex items-center justify-between gap-2"><span className="min-w-0 truncate font-semibold">{a.name}</span>{a.pain && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-300">molestia</span>}</span>
                <span className="block text-sm text-slate-400">{status(a)}</span>
              </Link>
            </li>
          ))}
          {data.athletes.length === 0 && <li className="text-sm text-slate-400">Sumá a tu primer alumno: te damos una invitación para mandarle.</li>}
        </ul>
      )}
      {data && (
        <Card className="space-y-2">
          <label htmlFor="alumno" className="eyebrow block text-slate-400">Sumar alumno</label>
          <input id="alumno" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Nombre" className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
          <Button className="w-full" disabled={!name.trim() || busy} onClick={() => void add()}>Crear invitación</Button>
          {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
        </Card>
      )}
    </section>
  )
}
