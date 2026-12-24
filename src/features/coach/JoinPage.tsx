import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { errorText } from '../../coach/api'
import { normalizeCode, prettyCode, validCode } from '../../coach/code'
import { useLink } from '../../coach/link'
import { connect } from '../../coach/sync'
import { getSettings } from '../../data/backup'
import { getDB } from '../../data/db'
import { isInstalled, isIOS } from '../../lib/install'
import { Button, Card, LINK_BUTTON } from '../../ui/Button'
import { AcceptDisclaimer } from '../../ui/Disclaimer'

/** Conectar este dispositivo con un código (C-01). El mismo lugar sirve para alumnos (A…) y entrenadores (E…). */
export function JoinPage() {
  const { code: fromUrl = '' } = useParams()
  const link = useLink()
  const navigate = useNavigate()
  const [text, setText] = useState(fromUrl)
  const [acceptedAt, setAcceptedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const settings = useLiveQuery(() => getSettings(getDB()))
  if (!settings) return null

  const code = normalizeCode(text)
  const valid = validCode(code)
  const athlete = code.startsWith('A')
  const needsDisclaimer = athlete && !settings.disclaimer

  if (link && !busy) {
    return (
      <section className="space-y-4">
        <h1 className="title text-3xl">Ya estás conectado</h1>
        <p className="text-slate-300">{link.role === 'athlete' ? `Tu entrenador es ${link.trainerName}.` : `Entraste como ${link.name}.`} Para usar otro código, primero desconectate en Ajustes.</p>
        <Link to={link.role === 'athlete' ? '/' : '/alumnos'} className={LINK_BUTTON}>Seguir</Link>
      </section>
    )
  }

  async function join() {
    setBusy(true)
    setError('')
    try {
      const l = await connect(getDB(), code, acceptedAt)
      navigate(l.role === 'trainer' ? '/alumnos' : '/', { replace: true })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="title text-3xl">Conectarme</h1>
      {!isInstalled() && isIOS() && (
        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold">Primero instalá la app</h2>
          <p>En iPhone, lo que hagas acá en el navegador no pasa a la app instalada, y el código sirve una sola vez.</p>
          <ol className="list-decimal space-y-1 pl-5"><li>Tocá Compartir → Agregar a inicio.</li><li>Abrila desde el ícono.</li><li>Elegí "Tengo un código de entrenador" y escribí{valid ? <> <strong className="digits">{prettyCode(code)}</strong></> : ' el código'}.</li></ol>
        </Card>
      )}
      <Card className="space-y-2">
        <label htmlFor="codigo" className="eyebrow block text-slate-400">Código</label>
        <input id="codigo" value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="A23-4567-89BC" className="digits h-13 w-full rounded-xl bg-bg px-3 text-xl uppercase ring-1 ring-line" />
        {code.length >= 11 && !valid && <p role="alert" className="text-sm text-red-300">Ese código no es válido. Revisalo: no usa 0, 1, O, I ni L.</p>}
      </Card>
      {valid && athlete && (
        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold">Qué va a ver tu entrenador</h2>
          <p><strong>Sí:</strong> tus sesiones terminadas, también las que ya tenés: fecha y horario, ejercicios, series, pesos, reps, descansos y esfuerzo (RIR).</p>
          <p><strong>No:</strong> nada de salud ni lo que escribís. Molestias, agujetas, sueño, energía, enfermo, alcohol, notas, peso corporal y calorías quedan solo en tu celular. Si algo te duele, avisale vos.</p>
          <p className="text-slate-400">Se guarda en el servidor de la app. Te desconectás cuando quieras desde Ajustes y se borra de ahí.</p>
        </Card>
      )}
      {valid && needsDisclaimer && <AcceptDisclaimer at={acceptedAt} onChange={setAcceptedAt} />}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <Button variant="primary" className="w-full" disabled={!valid || busy || (needsDisclaimer && acceptedAt === null)} onClick={() => void join()}>{busy ? 'Conectando…' : athlete || !valid ? 'Conectar y compartir mis sesiones' : 'Entrar como entrenador'}</Button>
      <Link to="/" className="flex min-h-11 items-center justify-center text-sm text-slate-400">Volver</Link>
    </section>
  )
}
