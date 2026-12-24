import type { Exercise } from './types'

/**
 * Catálogo de ejercicios listos para sumar (D-127) y de partida para quien instala la app sin datos (D-132). Valores de arranque míos, sin validar: rango, paso y descanso se afinan después en Ejercicios.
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
  // De partida (D-132): lo que falta para armar un plan completo desde cero.
  {
    id: 'bench_flat_barbell', name: 'Press banca plano (barra)', family: 'press_horizontal', unit: 'per_side',
    primary: ['chest'], secondary: ['triceps', 'delt_front'], range: [6, 10], increment: 2.5, restSec: 150, warmup: 'heavy', barKg: 20, safetyNote: 'Sin alguien que te asista o topes de seguridad, no llegues al fallo.',
  },
  {
    id: 'bench_flat_db', name: 'Press plano (mancuernas)', family: 'press_horizontal', unit: 'per_hand',
    primary: ['chest'], secondary: ['triceps', 'delt_front'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'chest_press_machine', name: 'Press de pecho (máquina)', family: 'press_horizontal', unit: 'total',
    primary: ['chest'], secondary: ['triceps', 'delt_front'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'incline_db_press', name: 'Press inclinado (mancuernas)', family: 'press_inclinado', unit: 'per_hand',
    primary: ['chest'], secondary: ['delt_front', 'triceps'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'pec_deck', name: 'Aperturas en máquina (pec deck)', family: 'aperturas', unit: 'total',
    primary: ['chest'], secondary: [], range: [10, 15], increment: 5, restSec: 90, warmup: 'none',
  },
  {
    id: 'fly_db', name: 'Aperturas (mancuernas)', family: 'aperturas', unit: 'per_hand',
    primary: ['chest'], secondary: [], range: [10, 15], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'ohp_barbell', name: 'Press militar (barra)', family: 'press_vertical', unit: 'per_side',
    primary: ['delt_front'], secondary: ['triceps', 'delt_side'], range: [6, 10], increment: 2.5, restSec: 150, warmup: 'heavy', barKg: 20,
  },
  {
    id: 'ohp_db', name: 'Press de hombros (mancuernas)', family: 'press_vertical', unit: 'per_hand',
    primary: ['delt_front'], secondary: ['triceps', 'delt_side'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'ohp_machine', name: 'Press militar (máquina)', family: 'press_vertical', unit: 'total',
    primary: ['delt_front'], secondary: ['triceps', 'delt_side'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'row_low_cable', name: 'Remo bajo (polea)', family: 'remo', unit: 'total',
    primary: ['upper_back'], secondary: ['lats', 'biceps', 'delt_rear'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'row_chest_supported_45', name: 'Remo esternal 45° (camilla)', family: 'remo', unit: 'total',
    primary: ['upper_back'], secondary: ['lats', 'biceps', 'delt_rear'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'row_barbell', name: 'Remo con barra', family: 'remo', unit: 'per_side',
    primary: ['upper_back'], secondary: ['lats', 'biceps', 'lower_back'], range: [8, 12], increment: 2.5, restSec: 150, warmup: 'heavy', barKg: 20, safetyNote: 'Cortar la serie si la lumbar se redondea.',
  },
  {
    id: 'row_db_incline', name: 'Remo con apoyo en banco (mancuernas)', family: 'remo', unit: 'per_hand',
    primary: ['upper_back'], secondary: ['lats', 'biceps', 'delt_rear'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'row_db_one_arm', name: 'Remo a un brazo (mancuerna)', family: 'remo', unit: 'per_hand',
    primary: ['lats'], secondary: ['upper_back', 'biceps'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'pulldown_pronated_wide', name: 'Jalón prono ancho', family: 'jalon_vertical', unit: 'total',
    primary: ['lats'], secondary: ['biceps', 'upper_back'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'pulldown_neutral', name: 'Jalón agarre neutro', family: 'jalon_vertical', unit: 'total',
    primary: ['lats'], secondary: ['biceps', 'upper_back'], range: [8, 12], increment: 5, restSec: 120, warmup: 'light',
  },
  {
    id: 'lateral_raise_db', name: 'Vuelos laterales (mancuernas)', family: 'vuelo_lateral', unit: 'per_hand',
    primary: ['delt_side'], secondary: [], range: [10, 15], increment: 2.5, restSec: 75, warmup: 'light',
  },
  {
    id: 'rear_delt_machine', name: 'Deltoide posterior (máquina)', family: 'delt_posterior', unit: 'total',
    primary: ['delt_rear'], secondary: [], range: [12, 15], increment: 5, restSec: 75, warmup: 'none',
  },
  {
    id: 'rear_delt_db', name: 'Deltoide posterior (mancuernas)', family: 'delt_posterior', unit: 'per_hand',
    primary: ['delt_rear'], secondary: [], range: [12, 15], increment: 2.5, restSec: 75, warmup: 'none',
  },
  {
    id: 'triceps_pushdown_cable', name: 'Tríceps polea (cuerda/barra)', family: 'triceps', unit: 'total',
    primary: ['triceps'], secondary: [], range: [10, 15], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'triceps_db_lying', name: 'Extensión de tríceps acostado (mancuernas)', family: 'triceps', unit: 'per_hand',
    primary: ['triceps'], secondary: [], range: [10, 15], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'triceps_db_overhead', name: 'Extensión de tríceps sobre la cabeza (mancuerna)', family: 'triceps', unit: 'total',
    primary: ['triceps'], secondary: [], range: [10, 15], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'curl_incline_db', name: 'Curl inclinado (mancuernas)', family: 'biceps', unit: 'per_hand',
    primary: ['biceps'], secondary: [], range: [8, 12], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'curl_hammer_db', name: 'Curl martillo (mancuernas)', family: 'biceps', unit: 'per_hand',
    primary: ['biceps'], secondary: [], range: [8, 12], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'curl_cable_low', name: 'Curl polea baja', family: 'biceps', unit: 'total',
    primary: ['biceps'], secondary: [], range: [8, 12], increment: 2.5, restSec: 90, warmup: 'none',
  },
  {
    id: 'squat_barbell', name: 'Sentadilla (barra)', family: 'sentadilla', unit: 'per_side',
    primary: ['quads'], secondary: ['glutes', 'lower_back'], range: [6, 10], increment: 2.5, restSec: 180, warmup: 'heavy', barKg: 20, safetyNote: 'Sin alguien que te asista o topes de seguridad, no llegues al fallo.',
  },
  {
    id: 'hack_squat', name: 'Sentadilla hack', family: 'sentadilla', unit: 'per_side',
    primary: ['quads'], secondary: ['glutes'], range: [8, 12], increment: 2.5, restSec: 150, warmup: 'heavy',
  },
  {
    id: 'squat_goblet', name: 'Sentadilla goblet (mancuerna)', family: 'sentadilla', unit: 'total',
    primary: ['quads'], secondary: ['glutes'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'light',
  },
  {
    id: 'leg_press_45', name: 'Prensa 45°', family: 'prensa', unit: 'per_side',
    primary: ['quads'], secondary: ['glutes'], range: [10, 15], increment: 2.5, restSec: 150, warmup: 'light', safetyNote: 'Cortar la serie si la pelvis se despega del respaldo.',
  },
  {
    id: 'split_squat_db', name: 'Sentadilla búlgara (mancuernas)', family: 'unilateral_pierna', unit: 'per_hand',
    primary: ['quads'], secondary: ['glutes'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'none', repsPerLeg: true,
  },
  {
    id: 'walking_lunge_db', name: 'Zancadas (mancuernas)', family: 'unilateral_pierna', unit: 'per_hand',
    primary: ['quads'], secondary: ['glutes'], range: [8, 12], increment: 2.5, restSec: 120, warmup: 'none', repsPerLeg: true,
  },
  {
    id: 'leg_extension', name: 'Sillón extensor', family: 'extension_cuadriceps', unit: 'total',
    primary: ['quads'], secondary: [], range: [10, 15], increment: 5, restSec: 90, warmup: 'light',
  },
  {
    id: 'rdl_barbell', name: 'Peso muerto rumano (barra)', family: 'bisagra_cadera', unit: 'per_side',
    primary: ['hamstrings'], secondary: ['glutes', 'lower_back'], range: [8, 12], increment: 2.5, restSec: 150, warmup: 'heavy', barKg: 20, safetyNote: 'Cortar la serie si la lumbar se redondea.',
  },
  {
    id: 'calf_press', name: 'Gemelos (máquina/prensa)', family: 'gemelos', unit: 'per_side',
    primary: ['calves'], secondary: [], range: [10, 15], increment: 2.5, restSec: 75, warmup: 'light',
  },
  {
    id: 'calf_raise_db', name: 'Gemelos de pie (mancuernas)', family: 'gemelos', unit: 'per_hand',
    primary: ['calves'], secondary: [], range: [10, 15], increment: 2.5, restSec: 75, warmup: 'none',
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
