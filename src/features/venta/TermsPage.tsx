import { Link } from 'react-router'
import { Disclaimer } from '../../ui/Disclaimer'
import { LegalLinks } from './LegalLinks'
import { LINK_BUTTON } from '../../ui/Button'
import { toISODate } from '../../engine/dates'
import { APP_NAME, PAY, priceText, SUBSCRIPTION, waLink, WHATSAPP } from '../../venta/config'
import { acceptanceText, GRACE_DAYS, TRIAL_DAYS } from '../../venta/license'
import { useAcceptance } from '../../venta/store'

/** Texto de las condiciones (C-05). Borrador propio: falta que lo mire un abogado. Si cambia el sentido, subir TERMS_VERSION. */
export function TermsText() {
  return (
    <div className="space-y-5 text-sm text-slate-300 [&_h2]:font-semibold [&_h2]:text-slate-100">
      <div className="space-y-2"><h2>Qué es</h2><Disclaimer /></div>
      <div className="space-y-2">
        <h2>Cuánto sale</h2>
        <p>Los primeros {TRIAL_DAYS} días son gratis y no te piden tarjeta. Después son {priceText} por mes, si querés seguir.</p>
        {(PAY || !SUBSCRIPTION) && <p><span className="font-semibold">Mes a mes:</span> pagás cuando querés. No se renueva solo: si un mes no pagás, no se te cobra nada.</p>}
        {SUBSCRIPTION && <p><span className="font-semibold">Débito automático:</span> lo activás vos en Mercado Pago, que te cobra todos los meses hasta que te des de baja. La baja es gratis, cuando quieras, y frena los cobros siguientes.</p>}
        <p>Cuando se vence hay {GRACE_DAYS} días más. Después no se pueden empezar sesiones nuevas, pero podés ver tu historial y exportarlo.</p>
        <p>Si te arrepentís de un pago, tenés 10 días corridos para pedir que te devuelvan el dinero, sin dar explicaciones, con el botón de arrepentimiento.</p>
        <LegalLinks />
      </div>
      <div className="space-y-2">
        <h2>Tus datos</h2>
        <p>La app no guarda tu nombre, mail ni teléfono, y no manda tus entrenamientos a ningún lado: quedan solo en este dispositivo. Nadie más los puede ver, y tampoco recuperar si perdés el celular. Hacé un backup cada tanto.</p>
        {WHATSAPP && <p>El nombre que ponés al aceptar va solo en el mensaje que mandás vos por WhatsApp. Quien te cobra guarda ese mensaje, con tu número de teléfono, como constancia de que aceptaste.</p>}
        <p>El número de la instalación es al azar y sirve solo para que el código funcione. Quien te cobra ve lo que vos le mandás por WhatsApp y lo que le muestra Mercado Pago. El servicio que aloja la página recibe datos técnicos de la conexión, como cualquier sitio web.</p>
        <p>Si borrás los datos del navegador o desinstalás la app, se pierde lo cargado y el número cambia: pedí otro código por los días que te queden.</p>
      </div>
    </div>
  )
}

export function TermsPage() {
  const done = useAcceptance()
  return (
    <section className="space-y-5">
      <Link to="/ajustes" className="-ml-1 flex min-h-11 items-center pr-3 text-sm text-slate-400">← Ajustes</Link>
      <h1 className="title text-3xl">Términos y condiciones</h1>
      <TermsText />
      {WHATSAPP && done && <a href={waLink(acceptanceText({ app: APP_NAME, id: done.id, day: toISODate(new Date(done.at)), version: done.version }))} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>Mandar de nuevo mi aceptación</a>}
    </section>
  )
}
