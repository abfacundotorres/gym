import { Link, useParams } from 'react-router'
import { priceText } from '../../venta/config'
import { longDate, TRIAL_DAYS } from '../../venta/license'
import { useAccess } from '../../venta/store'
import { LegalLinks } from './LegalLinks'
import { PayBox } from './PayBox'

export function ActivatePage() {
  const { code } = useParams()
  const access = useAccess()
  if (!access) return null
  return (
    <section className="space-y-4">
      <Link to="/ajustes" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Ajustes</Link>
      <header className="space-y-1">
        <h1 className="title text-3xl">Tu acceso</h1>
        <p className="text-sm text-slate-300">
          {access.left > 0
            ? `${access.paid ? 'Pago' : `Prueba gratis de ${TRIAL_DAYS} días`}: hasta el ${longDate(access.endsOn)}.`
            : `${access.paid ? 'El pago' : 'La prueba'} venció el ${longDate(access.endsOn)}.`} Son {priceText} por mes.
        </p>
      </header>
      <PayBox key={code ?? ''} initial={code ?? ''} />
      <Link to="/condiciones" className="flex min-h-11 items-center text-sm text-slate-400 underline">Condiciones y privacidad</Link>
      <LegalLinks />
    </section>
  )
}
