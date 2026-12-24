import { useState } from 'react'
import { getDB } from '../../data/db'
import { moveSets } from '../../data/sessionRepo'
import type { Exercise } from '../../engine/types'
import { UNIT_SHORT } from '../../engine/load'
import { Button } from '../../ui/Button'

/** "Estas series eran de otro ejercicio" (D-134): pasa lo cargado a otra variante, en la sesión en curso o en una terminada. */
export function MoveSetsPanel({ ex, options, sessionId, index, onDone }: { ex: Exercise; options: Exercise[]; sessionId: string; index: number; onDone: (to: number) => void }) {
  const [open, setOpen] = useState(false)
  if (options.length === 0) return null
  if (!open) return <Button className="w-full justify-start text-left" onClick={() => setOpen(true)}>Estas series eran de otro ejercicio</Button>
  return (
    <div role="group" aria-label="Pasar las series" className="space-y-2 rounded-2xl bg-surface p-3 ring-1 ring-line">
      <p className="text-sm text-slate-400">Pasar todas las series a:</p>
      {options.map((o) => (
        <Button key={o.id} className="w-full text-left" onClick={async () => { const to = await moveSets(getDB(), sessionId, index, o.id); setOpen(false); onDone(to) }}>
          {o.name}{o.unit !== ex.unit && <span className="block text-xs text-slate-400">Se carga en {UNIT_SHORT[o.unit]}: revisá los pesos después.</span>}
        </Button>
      ))}
      <Button variant="ghost" className="w-full" onClick={() => setOpen(false)}>Cancelar</Button>
    </div>
  )
}
