import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useLink } from '../../coach/link'
import { applyPendingPlan } from '../../coach/sync'
import { getDB } from '../../data/db'
import { toISODate, WEEKDAYS_ES } from '../../engine/dates'
import { Button, Card } from '../../ui/Button'

/** Plan nuevo del entrenador: se ve y se empieza a usar con un toque (C-02). No se aplica solo para no cambiar el plan a mitad de una sesión. */
export function CoachBanner() {
  const link = useLink()
  const navigate = useNavigate()
  const [msg, setMsg] = useState('')
  if (link?.role !== 'athlete' || !link.pending) return null
  const { days, exercises } = link.pending.body
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id

  async function use() {
    try {
      if (await applyPendingPlan(getDB(), toISODate(new Date()))) navigate('/')
      else setMsg('Terminá o descartá la sesión en curso y después usalo.')
    } catch {
      setMsg('No se pudo guardar el plan. Probá de nuevo.')
    }
  }
  return (
    <Card className="space-y-3 ring-accent">
      <h2 className="font-semibold">{link.trainerName} te mandó un plan</h2>
      <details className="text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center text-slate-300">Ver los {days.length} días</summary>
        <ul className="space-y-2">
          {days.map((d) => <li key={d.id}><p className="font-medium">{d.name} · {WEEKDAYS_ES[d.weekday]}</p><p className="text-slate-400">{d.items.map((i) => `${name(i.exerciseId)} ×${i.sets}`).join(', ')}</p></li>)}
        </ul>
      </details>
      <Button variant="primary" className="w-full" onClick={() => void use()}>Usar este plan</Button>
      <p className="text-xs text-slate-400">Reemplaza tu plan actual. Tu historial no se toca.</p>
      {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
    </Card>
  )
}
