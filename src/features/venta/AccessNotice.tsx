import { Link } from 'react-router'
import { longDate, WARN_DAYS } from '../../venta/license'
import { useAccess } from '../../venta/store'

/** Aviso en Hoy cuando queda poco o ya venció y corren los días de más. */
export function AccessNotice() {
  const a = useAccess()
  if (!a || a.state === 'blocked' || (a.state === 'ok' && a.left > WARN_DAYS)) return null
  const what = a.paid ? 'Tu mes' : 'Tu prueba gratis'
  return (
    <Link to="/activar" className="block rounded-xl bg-amber-500/10 p-3 text-sm text-amber-200 ring-1 ring-amber-500/30">
      {a.state === 'grace' ? `${what} venció el ${longDate(a.endsOn)}.` : a.left === 1 ? `${what} termina hoy.` : `${what} termina en ${a.left - 1} ${a.left === 2 ? 'día' : 'días'}.`} Tocá para seguir usándola.
    </Link>
  )
}
