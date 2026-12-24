import { trainBlock, type Block } from '../../coach/access'
import { useLink } from '../../coach/link'

/** La app comercial pide un entrenador o gimnasio. Solo una compilación con VITE_SOLO=1 deja usarla sin código (los tests de la app de siempre). */
export const SOLO = import.meta.env.VITE_SOLO === '1'
export const useTrainBlock = (): Block | null => trainBlock(useLink(), new Date().getTime(), SOLO)
