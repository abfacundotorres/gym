import { Link } from 'react-router'
import { VENTA } from '../../venta/config'

const LINK = 'flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-xs text-slate-300 underline ring-1 ring-line'

/** Los dos botones que pide la norma para ventas a distancia (C-07): a la vista en la primera pantalla y sin trámites previos. */
export function LegalLinks() {
  if (!VENTA) return null
  return (
    <nav aria-label="Baja y arrepentimiento" className="grid grid-cols-2 gap-2">
      <Link to="/baja" className={LINK}>Botón de baja de servicio</Link>
      <Link to="/arrepentimiento" className={LINK}>Botón de arrepentimiento</Link>
    </nav>
  )
}
