import { useState } from 'react'
import { getDB } from '../../data/db'
import { createVariant } from '../../data/exerciseRepo'
import { setPlanAlt } from '../../data/planRepo'
import { swapExercise } from '../../data/sessionRepo'
import type { Exercise, PlanItem, Unit } from '../../engine/types'
import { Button } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

const CHOICES: { unit: Unit; chip: string; suffix: string }[] = [
  { unit: 'total', chip: 'Discos / kg totales', suffix: 'discos' },
  { unit: 'bricks', chip: 'Ladrillos', suffix: 'máquina' },
  { unit: 'per_side', chip: 'Barra · por lado', suffix: 'barra' },
  { unit: 'per_hand', chip: 'Mancuernas · por mano', suffix: 'mancuernas' },
]

/** Nombre sugerido: el del ejercicio sin su paréntesis + el de la carga elegida. */
export function suggestedName(base: string, suffix: string): string {
  return `${base.replace(/\s*\([^()]*\)\s*$/, '')} (${suffix})`
}

/**
 * "Hoy lo cargo distinto" (D-86): crea en el momento una variante con otra unidad (p. ej. la misma máquina con discos),
 * la suma al plan como opción y cambia a ella. Cada variante guarda su historial; no se mezclan unidades.
 */
export function OtherLoadPanel({ ex, planItem, sessionId, index, onDone }: { ex: Exercise; planItem: PlanItem | undefined; sessionId: string; index: number; onDone: (to: number) => void }) {
  const choices = CHOICES.filter((c) => c.unit !== ex.unit)
  const [unit, setUnit] = useState<Unit>(choices[0]!.unit)
  const [name, setName] = useState('')
  const suffix = CHOICES.find((c) => c.unit === unit)!.suffix
  const finalName = name.trim() || suggestedName(ex.name, suffix)
  return (
    <div role="group" aria-label="Cargar de otra forma" className="space-y-2">
      <p className="text-sm text-slate-400">¿Cómo la cargás hoy? Se crea una variante con su propio historial y queda disponible para la próxima.</p>
      <div role="group" aria-label="Unidad de hoy" className="flex flex-wrap gap-1.5">
        {choices.map((c) => <Chip key={c.unit} compact active={unit === c.unit} onClick={() => { setUnit(c.unit); setName('') }}>{c.chip}</Chip>)}
      </div>
      <input aria-label="Nombre de la variante" value={name} onChange={(e) => setName(e.target.value)} placeholder={suggestedName(ex.name, suffix)} className="h-12 w-full rounded-xl bg-bg px-3 ring-1 ring-line" />
      <Button
        variant="primary"
        className="w-full"
        onClick={async () => {
          const db = getDB()
          const v = await createVariant(db, ex, finalName, unit)
          if (planItem) await setPlanAlt(db, planItem.exerciseId, v.id, true)
          onDone(await swapExercise(db, sessionId, index, v.id))
        }}
      >
        Crear y usar hoy
      </Button>
    </div>
  )
}
