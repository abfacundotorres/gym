import { trainBlock, type Block } from '../../coach/access'
import { useLink } from '../../coach/link'
import { VENTA } from '../../venta/config'
import { useAccess } from '../../venta/store'

/** La app comercial pide un entrenador o gimnasio. Solo una compilación con VITE_SOLO=1 deja usarla sin código (los tests de la app de siempre). */
export const SOLO = import.meta.env.VITE_SOLO === '1'
/** En la versión para particulares (C-05) no hay entrenador: manda la prueba o el pago. */
export function useTrainBlock(): Block | null {
  const link = useLink()
  const access = useAccess()
  if (VENTA) return access?.state === 'blocked' ? 'unpaid' : null
  return trainBlock(link, new Date().getTime(), SOLO)
}
