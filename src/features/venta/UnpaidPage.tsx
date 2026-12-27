import { Link } from 'react-router'
import { LINK_BUTTON } from '../../ui/Button'
import { priceText } from '../../venta/config'
import { useAccess } from '../../venta/store'
import { LegalLinks } from './LegalLinks'
import { PayBox } from './PayBox'

/** Se terminó la prueba o el mes: no se empiezan sesiones, pero los datos siguen a mano (C-05). */
export function UnpaidPage() {
  const access = useAccess()
  return (
    <section className="space-y-4">
      <h1 className="title text-3xl">{access?.paid ? 'Se terminó tu mes' : 'Se terminó la prueba'}</h1>
      <p className="text-slate-300">Para seguir registrando son {priceText} por mes. Lo que cargaste es tuyo: podés verlo y exportarlo siempre, pagues o no.</p>
      <PayBox />
      <div className="grid grid-cols-2 gap-2">
        <Link to="/historial" className={LINK_BUTTON}>Historial</Link>
        <Link to="/ajustes" className={LINK_BUTTON}>Exportar</Link>
      </div>
      <LegalLinks />
    </section>
  )
}
