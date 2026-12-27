import { VENTA } from '../../venta/config'

/** Va en cada pantalla donde se elige o se arma un plan (C-09). */
export function PlanWarning() {
  if (!VENTA) return null
  return (
    <p role="note" className="rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
      <span className="font-semibold">Son planes sugeridos, no una indicación.</span> Antes de empezar, consultá a un médico que evalúe tu estado de salud y revisá el plan con un entrenador. No entrenes sin esa supervisión.
    </p>
  )
}
