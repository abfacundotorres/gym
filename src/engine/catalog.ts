import type { Exercise } from './types'

/**
 * Catálogo de ejercicios listos para sumar (D-127). Valores de arranque míos, sin validar: rango, paso y descanso se afinan después en Ejercicios.
 * Cada uno nace sin historial. Los que comparten familia con uno que ya tenés (p. ej. `bisagra_cadera`) heredan su ficha de técnica y cuentan como variante.
 */
export type CatalogEntry = Omit<Exercise, 'archived' | 'zones'>

export const CATALOG: CatalogEntry[] = [
  {
    id: 'rdl_smith', name: 'Peso muerto rumano (Smith)', family: 'bisagra_cadera', unit: 'per_side',
    primary: ['hamstrings'], secondary: ['glutes', 'lower_back'], range: [8, 12], increment: 2.5, restSec: 150, warmup: 'heavy',
    safetyNote: 'Cortar la serie si la lumbar se redondea.',
    note: 'Barra guiada: más estable que la libre. Si conocés cuánto pesa la barra de tu Smith, cargala en Ejercicios.',
  },
  {
    id: 'rdl_dumbbell', name: 'Peso muerto rumano (mancuernas)', family: 'bisagra_cadera', unit: 'per_hand',
    primary: ['hamstrings'], secondary: ['glutes', 'lower_back'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
    safetyNote: 'Cortar la serie si la lumbar se redondea.',
  },
  {
    id: 'leg_curl_lying', name: 'Camilla femoral acostado', family: 'curl_femoral', unit: 'bricks',
    primary: ['hamstrings'], secondary: [], range: [10, 15], increment: 1, restSec: 120, warmup: 'none',
  },
  {
    id: 'leg_curl_seated', name: 'Camilla femoral sentado', family: 'curl_femoral', unit: 'bricks',
    primary: ['hamstrings'], secondary: [], range: [10, 15], increment: 1, restSec: 120, warmup: 'none',
  },
  {
    id: 'hip_thrust_machine', name: 'Hip thrust (máquina)', family: 'puente_gluteo', unit: 'total',
    primary: ['glutes'], secondary: ['hamstrings'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
    note: 'Si tu máquina carga con ladrillos en vez de discos, cambiá la unidad en Ejercicios.',
  },
  {
    id: 'hip_thrust_barbell', name: 'Hip thrust (barra)', family: 'puente_gluteo', unit: 'per_side', barKg: 20,
    primary: ['glutes'], secondary: ['hamstrings'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'back_extension_45', name: 'Extensión de cadera en banco 45°', family: 'extension_cadera', unit: 'total',
    primary: ['glutes'], secondary: ['hamstrings', 'lower_back'], range: [10, 15], increment: 2.5, restSec: 90, warmup: 'none',
    safetyNote: 'Subí hasta alinear el cuerpo; no hiperextiendas la lumbar arriba.',
  },
]

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Los del catálogo que todavía no tenés: ni por id ni por nombre (aunque esté archivado), ordenados por nombre. */
export function availableCatalog(existing: Iterable<Pick<Exercise, 'id' | 'name'>>, catalog: CatalogEntry[] = CATALOG): CatalogEntry[] {
  const ids = new Set<string>()
  const names = new Set<string>()
  for (const e of existing) {
    ids.add(e.id)
    names.add(norm(e.name))
  }
  return catalog.filter((c) => !ids.has(c.id) && !names.has(norm(c.name))).sort((a, b) => a.name.localeCompare(b.name))
}
