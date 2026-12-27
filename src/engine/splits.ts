import { availableCatalog } from './catalog'
import { gearOf, starterExercises } from './onboarding'
import { buildPlan, FULL_A, FULL_B, LOWER, PULL, PUSH, UPPER, type BuildInput, type BuiltDay, type Slot, type Template } from './planBuilder'
import { isCompound } from './risk'
import { DEFAULT_PACE, trimToTime } from './timeCap'
import type { Exercise, Muscle, Phase, PlanDay } from './types'

/**
 * Planes prearmados (D-138): repartos conocidos con sus variantes, a favor, en contra y para quién. Cada uno es una lista de días con "huecos"
 * que llena `buildPlan` con tus ejercicios. Textos y puntajes de la recomendación son criterio mío, sin validar.
 */
export const GOALS = ['muscle', 'strength', 'fat', 'lower', 'maintain'] as const
export type Goal = (typeof GOALS)[number]
export const GOAL_LABEL: Record<Goal, string> = { muscle: 'Ganar masa muscular', strength: 'Ganar fuerza', fat: 'Definir (bajar grasa)', lower: 'Glúteos y piernas', maintain: 'Mantenerme' }

export const SPLIT_KINDS = ['full', 'upper_lower', 'ppl', 'bro', 'hybrid'] as const
export type SplitKind = (typeof SPLIT_KINDS)[number]
export const KIND_LABEL: Record<SplitKind, string> = { full: 'Cuerpo completo (Full Body)', upper_lower: 'Torso / Pierna (Upper Lower)', ppl: 'Empuje / Tirón / Pierna (Push Pull Legs)', bro: 'Un músculo por día (Bro Split)', hybrid: 'Mixtos' }

export interface Split {
  id: string
  name: string
  kind: SplitKind
  /** Una línea: cómo es la semana. */
  summary: string
  pros: string[]
  cons: string[]
  fits: string
  templates: Template[]
  /** Objetivo para el que está pensado, si es uno en particular. */
  goal?: 'strength' | 'lower'
  /** Sesiones cortas. */
  short?: boolean
}

const CHEST: Slot[] = [['chest', 'c'], ['chest', 'c'], ['chest', 'i']]
const BACK: Slot[] = [['lats', 'c'], ['upper_back', 'c'], ['lats', 'c'], ['upper_back', 'c']]
const SHOULDERS: Slot[] = [['delt_front', 'c'], ['delt_side', 'i'], ['delt_rear', 'i']]
const ARMS: Slot[] = [['triceps', 'i'], ['biceps', 'i'], ['triceps', 'i'], ['biceps', 'i']]
const GLUTES: Slot[] = [['glutes', 'c'], ['hamstrings', 'c'], ['quads', 'c'], ['hamstrings', 'i'], ['calves', 'i']]
const QUADS: Slot[] = [['quads', 'c'], ['glutes', 'c'], ['quads', 'i'], ['hamstrings', 'i'], ['calves', 'i']]
const T = (name: string, slots: Slot[]): Template => ({ name, slots })

export const SPLITS: Split[] = [
  {
    id: 'full1', name: 'Full Body de 1 día', kind: 'full', summary: 'Una sesión con todo el cuerpo.',
    pros: ['Es lo mínimo para no perder lo ganado.', 'Entra en cualquier semana.'],
    cons: ['Poco volumen: difícil progresar mucho tiempo.', 'Si faltás, perdés la semana.'],
    fits: 'Semanas complicadas o para retomar.', templates: [T('Full Body', FULL_A)],
  },
  {
    id: 'full2', name: 'Full Body de 2 días', kind: 'full', summary: 'Todo el cuerpo dos veces, con ejercicios distintos.',
    pros: ['Casi todo el cuerpo trabaja dos veces con solo dos días.', 'Deja cinco días para recuperarte.'],
    cons: ['Sesiones largas si sumás muchos aislados.', 'Volumen justo para músculos rezagados.'],
    fits: 'Poco tiempo o mantener.', templates: [T('Full Body A', FULL_A), T('Full Body B', FULL_B)],
  },
  {
    id: 'full3', name: 'Full Body de 3 días', kind: 'full', summary: 'Todo el cuerpo en cada sesión: A, B y A con variantes.',
    pros: ['Practicás seguido los ejercicios: se aprenden más rápido.', 'Si faltás un día, igual entrenaste todo.', 'Reparte las series: llegás menos cansado a cada una.'],
    cons: ['Pierna y torso el mismo día: cansa.', 'Muchos cambios de máquina; con el gimnasio lleno se hace largo.'],
    fits: 'Principiantes y quien entrena 3 días.', templates: [T('Full Body A', FULL_A), T('Full Body B', FULL_B), T('Full Body C', FULL_A)],
  },
  {
    id: 'full3_short', name: 'Full Body corto', kind: 'full', short: true, summary: 'Tres sesiones de 4 ejercicios.',
    pros: ['Sesiones cortas.', 'Cuida lo que más rinde: los compuestos.', 'Fácil de sostener en semanas cargadas o de calor.'],
    cons: ['Casi sin trabajo directo de brazos, gemelos y hombro lateral.', 'Se queda corto si buscás mucho volumen.'],
    fits: 'Poco tiempo o cansancio acumulado.',
    templates: [
      T('Full Body corto A', [['quads', 'c'], ['chest', 'c'], ['upper_back', 'c'], ['delt_side', 'i']]),
      T('Full Body corto B', [['hamstrings', 'c'], ['delt_front', 'c'], ['lats', 'c'], ['biceps', 'i']]),
      T('Full Body corto C', [['quads', 'c'], ['chest', 'c'], ['lats', 'c'], ['triceps', 'i']]),
    ],
  },
  {
    id: 'strength3', name: 'Fuerza de 3 días', kind: 'full', goal: 'strength', summary: 'Repetís los mismos básicos, pesados: 4 a 6 reps en sentadilla y presses.',
    pros: ['Practicás los mismos levantamientos con más peso, que es lo que más mejora la fuerza.', 'Pocos ejercicios y progreso fácil de medir.'],
    cons: ['Exige buena técnica y descansos de 3 minutos o más.', 'Más carga sobre las articulaciones.', 'Menos trabajo para brazos y hombros.'],
    fits: 'Quien ya domina los básicos.',
    templates: [
      T('Fuerza A', [['quads', 'c'], ['chest', 'c'], ['upper_back', 'c'], ['triceps', 'i']]),
      T('Fuerza B', [['hamstrings', 'c'], ['delt_front', 'c'], ['lats', 'c'], ['biceps', 'i']]),
      T('Fuerza C', [['quads', 'c'], ['chest', 'c'], ['upper_back', 'c'], ['calves', 'i']]),
    ],
  },
  {
    id: 'hybrid3', name: 'Torso, Pierna y Full Body', kind: 'hybrid', summary: 'Un día de torso, uno de pierna y uno de todo.',
    pros: ['Cada zona grande trabaja dos veces con tres días.', 'Dos sesiones más enfocadas que un Full Body.'],
    cons: ['El día completo se hace pesado si llegás cansado.', 'Si faltás a uno, una zona queda en una sola vez.'],
    fits: 'Quien entrena 3 días y se aburre del Full Body.', templates: [T('Torso', UPPER), T('Pierna', LOWER), T('Full Body', FULL_A)],
  },
  {
    id: 'ppl3', name: 'Push Pull Legs de 3 días', kind: 'ppl', summary: 'Empuje, tirón y pierna, una vez cada uno.',
    pros: ['Sesiones ordenadas: los músculos que trabajan juntos van el mismo día.', 'Una semana para recuperar cada zona.'],
    cons: ['Cada músculo trabaja una sola vez por semana.', 'Si faltás un día, esa zona queda sin entrenar.'],
    fits: 'Quien prefiere enfocarse en una zona por día.', templates: [T('Empuje', PUSH), T('Tirón', [...PULL, ['delt_rear', 'i']]), T('Pierna', LOWER)],
  },
  {
    id: 'lower3', name: 'Glúteos y piernas de 3 días', kind: 'hybrid', goal: 'lower', summary: 'Pierna, torso y pierna.',
    pros: ['Glúteos y piernas dos veces por semana, con trabajo directo de glúteo.', 'El torso se mantiene con un día.'],
    cons: ['Pecho, espalda y brazos avanzan más lento.', 'Dos días de pierna cansan: dejá al menos un día entre ellos.'],
    fits: 'Prioridad en el tren inferior con 3 días.', templates: [T('Glúteos e isquios', GLUTES), T('Torso', UPPER), T('Cuádriceps y glúteos', QUADS)],
  },
  {
    id: 'ul4', name: 'Upper Lower de 4 días', kind: 'upper_lower', summary: 'Torso y pierna, dos veces cada uno.',
    pros: ['Cada músculo trabaja dos veces por semana.', 'Buen equilibrio entre volumen y descanso.', 'Fácil de acomodar en la semana.'],
    cons: ['Los días de torso son largos: pecho, espalda, hombros y brazos.', 'Los brazos quedan al final, con menos energía.'],
    fits: 'La mayoría de los que entrenan 4 días.', templates: [T('Torso A', UPPER), T('Pierna A', LOWER), T('Torso B', UPPER), T('Pierna B', LOWER)],
  },
  {
    id: 'strength4', name: 'Fuerza de 4 días', kind: 'upper_lower', goal: 'strength', summary: 'Torso y pierna con básicos pesados: 4 a 6 reps en sentadilla y presses.',
    pros: ['Más práctica de los básicos que con 3 días.', 'Sesiones más cortas que un Full Body de fuerza.'],
    cons: ['Exige buena técnica y descansos de 3 minutos o más.', 'Acumula fatiga: el deload importa más.'],
    fits: 'Quien ya domina los básicos y puede ir 4 días.',
    templates: [
      T('Torso fuerza A', [['chest', 'c'], ['upper_back', 'c'], ['delt_front', 'c'], ['triceps', 'i']]),
      T('Pierna fuerza A', [['quads', 'c'], ['hamstrings', 'c'], ['calves', 'i']]),
      T('Torso fuerza B', [['chest', 'c'], ['lats', 'c'], ['delt_front', 'c'], ['biceps', 'i']]),
      T('Pierna fuerza B', [['quads', 'c'], ['hamstrings', 'i'], ['calves', 'i']]),
    ],
  },
  {
    id: 'lower4', name: 'Glúteos y piernas de 4 días', kind: 'upper_lower', goal: 'lower', summary: 'Upper Lower con más glúteo y menos torso.',
    pros: ['Trabajo directo de glúteos dos veces por semana.', 'Un día cargado a la cadera y otro a los cuádriceps.'],
    cons: ['Dos sesiones de pierna exigentes.', 'El torso avanza más lento.'],
    fits: 'Prioridad en el tren inferior con 4 días.', templates: [T('Glúteos e isquios', GLUTES), T('Torso A', UPPER), T('Cuádriceps y glúteos', QUADS), T('Torso B', UPPER)],
  },
  {
    id: 'bro4', name: 'Bro Split de 4 días', kind: 'bro', summary: 'Pecho y tríceps, espalda y bíceps, pierna, hombros y brazos.',
    pros: ['Mucha atención a cada músculo, con sensación de trabajo fuerte.', 'Los brazos trabajan dos veces.'],
    cons: ['Pecho, espalda y pierna, una sola vez por semana.', 'Las últimas series de cada día rinden menos.', 'Si faltás, ese músculo queda sin entrenar.'],
    fits: 'Quien ya entrena hace tiempo y no falta.',
    templates: [T('Pecho y tríceps', [...CHEST, ['triceps', 'i']]), T('Espalda y bíceps', [...BACK, ['biceps', 'i']]), T('Pierna', LOWER), T('Hombros y brazos', [...SHOULDERS, ['triceps', 'i'], ['biceps', 'i']])],
  },
  {
    id: 'hybrid5', name: 'Push Pull Legs + Upper Lower', kind: 'hybrid', summary: 'Empuje, tirón, pierna, torso y pierna.',
    pros: ['Cada zona grande trabaja dos veces con cinco días.', 'Mezcla días enfocados con uno general.'],
    cons: ['Cinco días: cuesta sostenerlo si te cambia la semana.', 'Dos días de pierna exigentes.'],
    fits: 'Quien entrena 5 días y busca volumen.', templates: [T('Empuje', PUSH), T('Tirón', [...PULL, ['delt_rear', 'i']]), T('Pierna A', LOWER), T('Torso', UPPER), T('Pierna B', LOWER)],
  },
  {
    id: 'bro5', name: 'Bro Split de 5 días', kind: 'bro', summary: 'Pecho, espalda, pierna, hombros y brazos: uno por día.',
    pros: ['Sesiones simples, con un solo foco.', 'Una semana de recuperación por músculo.', 'Mucho trabajo directo de brazos y hombros.'],
    cons: ['La mayoría de los músculos, una vez por semana.', 'Muchas series seguidas del mismo músculo: las últimas rinden menos.', 'Si faltás un día, ese músculo espera dos semanas.'],
    fits: 'Avanzados constantes que disfrutan este formato.', templates: [T('Pecho', CHEST), T('Espalda', BACK), T('Pierna', LOWER), T('Hombros', SHOULDERS), T('Brazos', ARMS)],
  },
  {
    id: 'ppl6', name: 'Push Pull Legs de 6 días', kind: 'ppl', summary: 'Empuje, tirón y pierna, dos vueltas por semana.',
    pros: ['Cada músculo trabaja dos veces, con mucho volumen posible.', 'Sesiones enfocadas y más cortas.'],
    cons: ['Un solo día de descanso.', 'Exige dormir y comer bien.', 'Faltar seguido lo desarma.'],
    fits: 'Avanzados con tiempo y buena recuperación.',
    templates: [T('Empuje A', PUSH), T('Tirón A', [...PULL, ['delt_rear', 'i']]), T('Pierna A', LOWER), T('Empuje B', PUSH), T('Tirón B', PULL), T('Pierna B', LOWER)],
  },
  {
    id: 'arnold6', name: 'Arnold Split', kind: 'hybrid', summary: 'Pecho y espalda, hombros y brazos, pierna: dos vueltas por semana.',
    pros: ['Hombros y brazos tienen su propio día, frescos.', 'Cada músculo trabaja dos veces.'],
    cons: ['Pecho y espalda juntos es una sesión dura.', 'Un solo día de descanso.', 'Los hombros y brazos trabajan casi todos los días.'],
    fits: 'Avanzados que priorizan el torso.',
    templates: [
      T('Pecho y espalda A', [['chest', 'c'], ['lats', 'c'], ['chest', 'i'], ['upper_back', 'c']]), T('Hombros y brazos A', [['delt_front', 'c'], ['delt_side', 'i'], ['triceps', 'i'], ['biceps', 'i']]), T('Pierna A', LOWER),
      T('Pecho y espalda B', [['chest', 'c'], ['lats', 'c'], ['chest', 'i'], ['upper_back', 'c']]), T('Hombros y brazos B', [['delt_side', 'i'], ['delt_rear', 'i'], ['triceps', 'i'], ['biceps', 'i']]), T('Pierna B', LOWER),
    ],
  },
]
export const splitById = (id: string | undefined): Split | undefined => SPLITS.find((s) => s.id === id)

/** Días sueltos para sumar uno al plan (D-137). */
export const DAY_TEMPLATES: Template[] = [
  T('Full Body', FULL_A), T('Torso', UPPER), T('Pierna', LOWER), T('Empuje', PUSH), T('Tirón', PULL), T('Glúteos y piernas', GLUTES),
  T('Pecho', CHEST), T('Espalda', BACK), T('Hombros', SHOULDERS), T('Brazos', ARMS),
]

export const ZONES = ['Pecho', 'Espalda', 'Pierna'] as const
const ZONE_OF: Partial<Record<Muscle, (typeof ZONES)[number]>> = { chest: 'Pecho', lats: 'Espalda', upper_back: 'Espalda', quads: 'Pierna', hamstrings: 'Pierna', glutes: 'Pierna' }
/** En cuántos días de la semana se trabaja directo cada zona grande. */
export function zoneFrequency(s: Pick<Split, 'templates'>): Record<(typeof ZONES)[number], number> {
  const f = { Pecho: 0, Espalda: 0, Pierna: 0 }
  for (const t of s.templates) for (const z of new Set(t.slots.flatMap(([m]) => ZONE_OF[m] ?? []))) f[z] += 1
  return f
}

export interface Prefs { goal: Goal; days: number; level: 'new' | 'trained'; short: boolean }

export function goalOfPhase(phase: Phase | null | undefined): Goal {
  return phase === 'cut' ? 'fat' : phase === 'maintain' ? 'maintain' : 'muscle'
}

/** Puntaje de un plan para lo que buscás; null si pide más días de los que tenés. */
export function splitScore(s: Split, p: Prefs): number | null {
  const n = s.templates.length
  if (n > p.days) return null
  const twice = Object.values(zoneFrequency(s)).every((x) => x >= 2)
  let x = 0
  if (p.goal === 'maintain') x += n === 1 ? 0 : 3 - n // con poco alcanza: dos días antes que más
  else x += (twice ? 2 : 0) - 3 * (p.days - n)
  if (s.goal) x += s.goal === p.goal ? 6 : -4
  if (p.goal === 'fat') x += s.kind === 'full' || s.kind === 'upper_lower' ? 1 : n >= 5 ? -1 : 0
  if (p.level === 'new') x += (s.kind === 'full' ? 3 : s.kind === 'upper_lower' ? 1 : s.kind === 'bro' ? -3 : 0) - (n >= 5 ? 6 : 0) - (s.goal === 'strength' ? 6 : 0)
  if (s.short) x += p.short ? 3 : -1
  return x
}

/** Planes que entran en tus días, del que más te conviene al que menos. A igual puntaje, el orden de la lista. */
export function rankSplits(p: Prefs): Split[] {
  return SPLITS.map((s, i) => ({ s, i, x: splitScore(s, p) })).filter((r) => r.x != null).sort((a, b) => b.x! - a.x! || a.i - b.i).map((r) => r.s)
}

/** Por qué se recomienda, en frases cortas. */
export function splitReasons(s: Split, p: Prefs): string[] {
  const n = s.templates.length
  const out: string[] = []
  if (s.goal && s.goal === p.goal) out.push(p.goal === 'strength' ? 'Está pensado para fuerza: básicos pesados y repetidos.' : 'Pone el foco en glúteos y piernas.')
  if (n === p.days) out.push(`Usa ${n === 1 ? 'el día que tenés' : `los ${n} días que tenés`}.`)
  else out.push(p.goal === 'maintain' ? `Para mantener alcanza con ${n} ${n === 1 ? 'día' : 'días'}.` : `Usa ${n} de tus ${p.days} días: el resto, descanso.`)
  if (Object.values(zoneFrequency(s)).every((x) => x >= 2)) out.push('Cada zona grande trabaja al menos dos veces por semana.')
  if (p.level === 'new' && s.kind === 'full' && n > 1) out.push('Repetir los ejercicios seguido ayuda a aprenderlos.')
  if (p.short && s.short) out.push('Son sesiones cortas.')
  if (p.goal === 'fat') out.push('Para bajar grasa manda la comida: este plan ayuda a no perder músculo.')
  if (p.goal === 'strength' && s.goal !== 'strength' && p.level === 'new') out.push('Primero conviene aprender los básicos con reps medias; después, un plan de fuerza.')
  else if (s.goal !== p.goal && (p.goal === 'strength' || p.goal === 'lower')) out.push(`Con ${p.days} ${p.days === 1 ? 'día' : 'días'} no hay un plan específico para ese objetivo: este es el más cercano.`)
  return out
}

export const STRENGTH_RANGE: [number, number] = [4, 6]
const STRENGTH_FAMILIES = new Set(['press_horizontal', 'press_vertical', 'sentadilla'])

/** Tope de series por ejercicio: menos si recién empezás o tenés poco tiempo. */
export const maxSetsFor = (p: Pick<Prefs, 'level' | 'short'>): number => (p.level === 'new' || p.short ? 3 : 4)

/** Días de la semana de arranque para un plan de `n` días: los de tu plan actual si coinciden. */
export function defaultWeekdays(n: number, current: number[] = []): number[] {
  const own = [...new Set(current)]
  return own.length === n ? own : ([[], [1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5, 6]][n] ?? [1, 2, 3, 4, 5, 6])
}

/**
 * Tus ejercicios más los del catálogo que hagan falta para que ningún hueco quede vacío. Solo completa: si ya tenés uno para ese
 * músculo, se usa el tuyo. Lo que sale del catálogo respeta el equipo que se deduce de tus ejercicios.
 */
export function withCatalogGaps(exercises: Exercise[], templates: Template[]): Exercise[] {
  const mine = exercises.filter((e) => !e.archived && !e.cardio && e.unit !== 'minutes')
  const allowed = new Set(starterExercises(gearOf(exercises)).map((e) => e.id))
  const catalog = availableCatalog(exercises).filter((c) => allowed.has(c.id))
  const out = [...exercises]
  const need = new Map<string, number>()
  for (const t of templates) {
    const day = new Map<string, number>()
    for (const [m, k] of t.slots) day.set(`${m}:${k}`, (day.get(`${m}:${k}`) ?? 0) + 1)
    for (const [k, n] of day) need.set(k, Math.max(need.get(k) ?? 0, n))
  }
  const has = (e: Exercise, key: string) => { const [m, k] = key.split(':'); return e.primary.includes(m as Muscle) && (k === 'c') === isCompound(e) }
  for (const [key, n] of need) {
    let missing = n - [...mine, ...out.slice(exercises.length)].filter((e) => has(e, key)).length
    for (const c of catalog) if (missing > 0 && !out.some((e) => e.id === c.id) && has(c, key)) { out.push(structuredClone(c)); missing -= 1 }
  }
  return out
}

/** Arma un plan prearmado con tus ejercicios, para los días que elegiste. */
export function buildSplit(s: Split, input: Omit<BuildInput, 'templates' | 'pinned'>, current: PlanDay[] = []): BuiltDay[] {
  const strength = s.goal === 'strength'
  const byId = new Map(input.exercises.map((e) => [e.id, e]))
  // En fuerza, los básicos con barra o disco van antes que tu más usado, y se repiten en vez de rotar.
  const usage = strength ? new Map(input.exercises.map((e) => [e.id, (input.usage.get(e.id) ?? 0) + (e.warmup === 'heavy' && STRENGTH_FAMILIES.has(e.family) ? 1e6 : 0)])) : input.usage
  const old = new Map(current.flatMap((d) => d.items).flatMap((i) => (i.rangeOverride ? [[i.exerciseId, i.rangeOverride] as const] : [])))
  const heavy = (id: string) => { const ex = byId.get(id)!; return strength && ex.warmup === 'heavy' && STRENGTH_FAMILIES.has(ex.family) }
  return buildPlan({ ...input, usage, templates: s.templates, ...(strength ? { pinned: true } : {}) }).map((d) => ({
    ...d,
    items: [...d.items.filter((i) => heavy(i.exerciseId)), ...d.items.filter((i) => !heavy(i.exerciseId))].map((i) => {
      if (heavy(i.exerciseId)) return { ...i, rangeOverride: [...STRENGTH_RANGE] as [number, number] }
      // Un rango que ajustaste (D-81) se conserva; el de un plan de fuerza anterior, no.
      const r = old.get(i.exerciseId)
      return r && r[1] > STRENGTH_RANGE[1] ? { ...i, rangeOverride: r } : i
    }),
  }))
}

/** Un día suelto prearmado: como `buildPlan`, pero con un tope de series, porque el resto de la semana ya tiene su volumen. */
export function buildDay(t: Template, weekday: number, input: Omit<BuildInput, 'templates' | 'weekdays' | 'pinned'>): BuiltDay {
  return buildPlan({ ...input, weekdays: [weekday], templates: [t], maxSets: Math.min(input.maxSets ?? 3, 3) })[0]!
}

/** Minutos aproximados del día, a tu ritmo (D-141): el mismo cálculo que al ajustar la sesión al tiempo que tenés. */
export function dayMinutes(d: Pick<PlanDay, 'items'>, byId: Map<string, Exercise>, pace = DEFAULT_PACE): number {
  return Math.round(trimToTime(d, byId, Infinity, pace).fullMinutes / 5) * 5
}

/** Ajusta un plan armado a mano a los días elegidos: conserva los que siguen, saca los que no y agrega vacíos. */
export function syncDays(plan: PlanDay[], weekdays: number[]): PlanDay[] {
  const byDay = new Map(plan.map((d) => [d.weekday, d]))
  return [...new Set(weekdays)].sort((a, b) => a - b).map((w, i) => byDay.get(w) ?? { id: `plan-${w}`, name: `Día ${i + 1}`, weekday: w, items: [] })
}
