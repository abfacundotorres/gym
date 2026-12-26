import type { Factor } from './factors'
// Tipos de dominio compartidos por el motor, la capa de datos y la UI.
import type { ISODate } from './dates'
import type { Rules } from './rules'

/** Temas de la app (D-101). Los colores de cada uno viven en src/index.css; el modo (claro u oscuro) y los nombres, en src/lib/themes.ts. */
export const THEME_IDS = ['dark', 'light', 'midnight', 'amber', 'forest', 'violet', 'rose', 'contrast', 'paper'] as const
export type ThemeId = (typeof THEME_IDS)[number]

export const MUSCLES = [
  'chest', 'lats', 'upper_back', 'delt_front', 'delt_side', 'delt_rear', 'biceps',
  'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'lower_back',
] as const
export type Muscle = (typeof MUSCLES)[number]

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Pecho', lats: 'Dorsales', upper_back: 'Espalda alta', delt_front: 'Deltoide anterior',
  delt_side: 'Deltoide lateral', delt_rear: 'Deltoide posterior', biceps: 'Bíceps', triceps: 'Tríceps',
  quads: 'Cuádriceps', hamstrings: 'Isquios', glutes: 'Glúteos', calves: 'Gemelos', lower_back: 'Lumbar',
}

/** Zonas del cuerpo para anotar molestias (D-76). El catálogo de músculos no tiene cuello ni antebrazo: la relación con los ejercicios es aproximada y se corrige a mano. */
export const ZONES = ['neck', 'shoulder', 'elbow', 'wrist', 'upper_back', 'lower_back', 'hip', 'knee', 'ankle'] as const
export type Zone = (typeof ZONES)[number]

export const ZONE_LABELS: Record<Zone, string> = {
  neck: 'Cuello', shoulder: 'Hombro', elbow: 'Codo', wrist: 'Muñeca', upper_back: 'Espalda alta',
  lower_back: 'Lumbar', hip: 'Cadera', knee: 'Rodilla', ankle: 'Tobillo',
}

export type PainLevel = 'molestia' | 'dolor'

/** Cambio hecho al plan por una molestia (D-77), con lo necesario para deshacerlo cuando pase. */
export type PlanAdjustment =
  | { kind: 'swap'; planDayId: string; from: string; to: string }
  | { kind: 'sets'; planDayId: string; exerciseId: string; from: number; to: number }

/** Molestia de una zona, anotada suelta o desde un ejercicio. Activa mientras no tenga `resolvedOn`. */
export interface ZoneIssue {
  id: string
  zone: Zone
  severity: PainLevel
  startedOn: ISODate
  resolvedOn?: ISODate
  note?: string
  /** Ejercicio y sesión desde donde se marcó, si vino de ahí. */
  exerciseId?: string
  sessionId?: string
  /** Cambios al plan aplicados por esta molestia que todavía no se deshicieron ni se dejaron (D-77). */
  planChanges?: PlanAdjustment[]
}

export const UNITS = ['per_side', 'per_hand', 'total', 'bricks', 'minutes'] as const
export type Unit = (typeof UNITS)[number]

export const SET_FLAGS = ['rp', 'drop', 'rebote', 'asist'] as const
export type SetFlag = (typeof SET_FLAGS)[number]

export type Confidence = 'alta' | 'media' | 'baja'
export type Warmup = 'heavy' | 'light' | 'none'

export interface Exercise {
  id: string
  name: string
  family: string
  unit: Unit
  barKg?: number
  sledKg?: number | null
  repsPerLeg?: boolean
  cardio?: boolean
  primary: Muscle[]
  secondary: Muscle[]
  range: [number, number]
  increment: number
  restSec: number
  warmup: Warmup
  safetyNote?: string
  note?: string
  archived?: boolean
  /** Zonas que carga, si se corrigieron a mano (D-76). Sin el campo se deducen de los músculos. */
  zones?: Zone[]
}

export interface PlanItem {
  exerciseId: string
  sets: number
  rangeOverride?: [number, number]
  alt: string[]
  optional?: boolean
}

export interface PlanDay {
  id: string
  name: string
  /** 0 = domingo … 6 = sábado */
  weekday: number
  items: PlanItem[]
}

/** Fase del mesociclo (D-69), declarada por el usuario: la app no conoce el peso corporal ni las calorías. Sin campo = sin definir. */
export type Phase = 'bulk' | 'cut' | 'maintain'

export interface Mesocycle {
  id: string
  startDate: ISODate
  accumulationWeeks: number
  deloadWeeks: number
  /** Deload adelantado: lunes de la semana en que empieza (reemplaza el cálculo por accumulationWeeks). */
  deloadFrom?: ISODate
  status: 'active' | 'finished'
  notes: string
  phase?: Phase
  /** Plantilla del bloque siguiente, preparada de antemano (D-73): copia editable del plan que se aplica al empezarlo. */
  nextPlan?: PlanDay[]
}

export interface SetEntry {
  id: string
  type: 'A' | 'W'
  weight: number | null
  reps: number | null
  /** Solo cardio (unit = minutes). */
  minutes?: number
  flag?: SetFlag
  /** Con flag 'rp': reps antes de la primera pausa. */
  repsBeforePause?: number
  rir?: number
  note?: string
  /** ms epoch; null en datos importados. */
  doneAt?: number | null
  /** Descanso real (s) desde la serie anterior del mismo ejercicio (D-44). */
  restSec?: number
}

export interface SessionItem {
  exerciseId: string
  note?: string
  sets: SetEntry[]
  skipped?: boolean
  swappedFrom?: string
  /** Sin campo = alta. */
  confidence?: Confidence
  /** Molestia o dolor que hubo en este ejercicio (D-52). */
  pain?: 'molestia' | 'dolor'
  /** Agujetas en su músculo al empezar la sesión (D-90): 1 poco, 2 bastante, 3 mucho. Con 2 o más no es base de progresión. */
  sore?: 1 | 2 | 3
  /** Meta de reserva de este ejercicio (D-103), según su tipo. Sin campo = la de la sesión. */
  targetRir?: number
  /** Superserie (D-66): los ejercicios con el mismo id se hacen juntos, en rondas. Sin campo = ejercicio suelto. */
  group?: string
}

export interface Readiness { sleep: number; energy: number }

/** Cómo fue el músculo en una sesión (D-92): pump 1 poco, 2 bien, 3 mucho; carga 1 fácil, 2 justa, 3 pesada. */
export interface MuscleFeedback { pump?: 1 | 2 | 3; work?: 1 | 2 | 3 }

export interface Session {
  id: string
  date: ISODate
  planDayId: string
  mesocycleId: string | null
  readiness?: Readiness
  /** La sesión se hizo en semana de deload (se fija al empezar). */
  deload?: boolean
  /** Sesión de vuelta tras una pausa (D-74): los días sin entrenar al empezar. Menos series y carga; no es base de progresión. */
  comebackDays?: number
  /** Se empezó con "poco tiempo hoy": sin ejercicios opcionales (D-53). */
  short?: boolean
  /** Se llegó a duras penas (D-90): hoy no se suben cargas y se sugiere una serie menos. */
  offDay?: boolean
  /** Factores del día (D-95): dormí mal, calor, estrés, comí poco, enfermo, alcohol. */
  factors?: Factor[]
  /** Ejercicios que tienen deload liviano esta semana (D-100): mitad de series, mismo peso. Solo con `deload`. */
  lightDeload?: string[]
  /** RIR objetivo de la sesión (D-91), fijado al empezarla según la semana del bloque. Sin campo = sin meta (sin bloque o en deload). */
  targetRir?: number
  /** Pump y carga por músculo, respondidos al terminar (D-92). Solo lo que se contestó. */
  feedback?: Partial<Record<Muscle, MuscleFeedback>>
  /** Series de más (+1) o de menos (−1) que el plan para hoy, por ejercicio del plan (D-93). Fijadas al empezar. Solo los ejercicios con ajuste. */
  setsDelta?: Record<string, 1 | -1>
  /** Se ajustó al tiempo disponible (D-141): minutos elegidos y series de hoy de los ejercicios que quedaron. Los que no están en `sets` quedaron afuera. */
  timeCap?: { minutes: number; sets: Record<string, number> }
  /** Sesión extra (D-130): la armaste vos con los ejercicios que quisiste (p. ej. lo que faltó otro día). `planDayId` es el día del que parte; no cuenta como una sesión del plan. */
  extra?: true
  /** Ejercicios que se sumaron a esta sesión sin estar en el plan (D-129): ejercicio → series que se propusieron. */
  extras?: Record<string, number>
  /** Agujetas por músculo al empezar (D-90). Solo los músculos por los que se preguntó y marcaron algo. */
  soreness?: Partial<Record<Muscle, 1 | 2 | 3>>
  note: string
  startedAt: number | null
  finishedAt: number | null
  status: 'in_progress' | 'finished'
  source: 'seed' | 'app'
  items: SessionItem[]
  /** Derivado de items (índice multiEntry). */
  exerciseIds: string[]
}

/** Datos del cuerpo para estimar el gasto (D-139). Sin `sex` = no lo dijo. */
export interface BodyProfile { heightCm: number; birthYear: number; sex?: 'm' | 'f'; activity: 'low' | 'mid' | 'high' }

export interface Settings {
  kgPerBrick: number
  /** Overrides por ejercicio; si falta, se usa el del ejercicio. */
  restSecOverrides: Record<string, number>
  volumeTarget: Record<Muscle, [number, number]>
  theme: ThemeId
  lastBackupAt: number | null
  /** Descanso entre aproximaciones (s); 0 = sin temporizador. Sin campo = el de por defecto (D-71). */
  warmupRestSec?: number
  /** Reglas del motor que se cambiaron (solo esas; el resto, por defecto) (D-78). */
  rules?: Partial<Rules>
  /** Calorías diarias que comés hoy (promedio) y desde cuándo, para ajustarlas según el peso (D-117). Opcional. */
  nutrition?: { kcal: number; since: ISODate }
  /** Altura y datos para estimar calorías y macros (D-139). Opcional. */
  body?: BodyProfile
  /** Modo esencial: durante la sesión solo se ven los avisos que cambian una decisión (D-125). */
  essential?: boolean
  /** Aviso de responsabilidad aceptado en el alta (D-133): qué versión del texto y cuándo (ms epoch). */
  disclaimer?: { version: number; at: number }
}

export const DISCLAIMER_VERSION = 1

export function defaultSettings(): Settings {
  const volumeTarget = {} as Record<Muscle, [number, number]>
  for (const m of MUSCLES) volumeTarget[m] = [6, 12]
  return { kgPerBrick: 4.2, restSecOverrides: {}, volumeTarget, theme: 'dark', lastBackupAt: null }
}

export interface DataQuality {
  source: string
  notes: string[]
  importedAt: number
}
