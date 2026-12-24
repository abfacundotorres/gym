import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getDB } from '../../data/db'
import { addCatalogExercise } from '../../data/exerciseRepo'
import { addExerciseToDay } from '../../data/planRepo'
import { addExtraExercise } from '../../data/sessionRepo'
import { availableCatalog, type CatalogEntry } from '../../engine/catalog'
import type { Exercise, Session } from '../../engine/types'
import { Button } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

const SHOWN = 6
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Sumar un ejercicio a la sesión en curso (D-129): uno de tus ejercicios o del catálogo. Solo vale para hoy, salvo que lo dejes también en el plan. */
export function AddToSessionPanel({ session, exercises }: { session: Session; exercises: Map<string, Exercise> }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [toPlan, setToPlan] = useState(false)
  if (!open) return <Button className="w-full" onClick={() => setOpen(true)}>+ Sumar un ejercicio hoy</Button>
  const inSession = new Set(session.items.map((i) => i.exerciseId))
  const match = (name: string) => !q.trim() || norm(name).includes(norm(q.trim()))
  const mine = [...exercises.values()].filter((e) => !e.archived && !e.cardio && !inSession.has(e.id) && match(e.name)).sort((a, b) => a.name.localeCompare(b.name))
  const catalog = availableCatalog(exercises.values()).filter((c) => match(c.name))

  const hidden = Math.max(0, mine.length - SHOWN) + Math.max(0, catalog.length - SHOWN)

  async function add(id: string, entry?: CatalogEntry) {
    const db = getDB()
    if (entry) await addCatalogExercise(db, entry)
    const index = await addExtraExercise(db, session.id, id)
    if (toPlan) await addExerciseToDay(db, session.planDayId, id)
    navigate(`/sesion/${session.id}/${index}`)
  }

  return (
    <div role="group" aria-label="Sumar a la sesión" className="space-y-2 rounded-2xl bg-surface p-3">
      <input aria-label="Buscar ejercicio para hoy" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ej.: lateral, gemelo)" className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
      <ul className="space-y-1.5">
        {mine.slice(0, SHOWN).map((e) => (
          <li key={e.id}><Button className="w-full justify-start text-left" onClick={() => void add(e.id)}>+ {e.name}</Button></li>
        ))}
        {catalog.slice(0, SHOWN).map((c) => (
          <li key={c.id}><Button className="w-full justify-start text-left" onClick={() => void add(c.id, c)}>+ {c.name} <span className="text-xs text-slate-400">(catálogo)</span></Button></li>
        ))}
      </ul>
      {mine.length + catalog.length === 0 && <p className="text-xs text-slate-400">No hay ninguno con ese nombre. Podés crearlo en Plan → Agregar ejercicio.</p>}
      {hidden > 0 && <p className="text-xs text-slate-400">Hay {hidden} más: escribí para buscar.</p>}
      <Chip active={toPlan} onClick={() => setToPlan(!toPlan)}>También dejarlo en el plan de este día</Chip>
      <p className="text-xs text-slate-400">Entra con 3 series al final de la sesión. Si no lo dejás en el plan, es solo para hoy.</p>
      <Button variant="ghost" className="w-full" onClick={() => { setOpen(false); setQ('') }}>Cancelar</Button>
    </div>
  )
}
