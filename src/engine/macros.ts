import { KCAL_PER_KG } from './nutrition'
import type { BodyProfile, Phase } from './types'

/**
 * Macros por objetivo (D-139). Punto de partida, no una dieta: gasto en reposo por Mifflin-St Jeor, un factor de actividad y un ajuste
 * según el objetivo. Si anotás lo que comés y tu peso, se usa tu gasto real en vez de la fórmula. Porcentajes y gramos por kg: pautas
 * generales elegidas por mí, sin validar.
 */
export const NUTRI_GOALS = ['muscle', 'recomp', 'maintain', 'fat'] as const
export type NutriGoal = (typeof NUTRI_GOALS)[number]
export const NUTRI_LABEL: Record<NutriGoal, string> = { muscle: 'Ganar músculo', recomp: 'Recomponer', maintain: 'Mantenerme', fat: 'Bajar grasa' }

interface GoalRule { pct: number; protein: number; fat: number; hint: string }
export const GOAL_RULE: Record<NutriGoal, GoalRule> = {
  muscle: { pct: 0.1, protein: 1.8, fat: 0.9, hint: 'Un poco por encima de lo que gastás. Subir más rápido suma sobre todo grasa.' },
  recomp: { pct: 0, protein: 2, fat: 0.8, hint: 'Comés lo que gastás, con más proteína: el peso queda parejo y la idea es cambiar grasa por músculo. Es lento.' },
  maintain: { pct: 0, protein: 1.6, fat: 0.9, hint: 'Comés lo que gastás. El peso queda parejo.' },
  fat: { pct: -0.2, protein: 2.2, fat: 0.8, hint: 'Un quinto menos de lo que gastás, con más proteína para cuidar el músculo.' },
}

export const ACTIVITY: Record<BodyProfile['activity'], { factor: number; label: string }> = {
  low: { factor: 1.3, label: 'Sentado casi todo el día' },
  mid: { factor: 1.45, label: 'De pie o camino bastante' },
  high: { factor: 1.65, label: 'Trabajo físico' },
}
/** Lo que suma al factor cada día de entrenamiento por semana. */
export const TRAIN_FACTOR = 0.04

export const MIN_AGE = 18
/** Por debajo de este IMC no se propone comer menos de lo que gastás. */
export const NO_DEFICIT_BMI = 20
/** Para la proteína y la grasa no se cuenta el peso por encima de este IMC. */
export const BMI_CAP = 30

/** "178", "1,78" o "1.78" → 178; fuera de 120 a 230 cm → null. */
export function parseHeight(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null
  const cm = Math.round(Number(t) < 3 ? Number(t) * 100 : Number(t))
  return cm >= 120 && cm <= 230 ? cm : null
}

export const bmi = (kg: number, cm: number): number => kg / (cm / 100) ** 2

export type BmiBand = 'low' | 'normal' | 'high' | 'very_high'
export function bmiBand(v: number): BmiBand {
  return v < 18.5 ? 'low' : v < 25 ? 'normal' : v < 30 ? 'high' : 'very_high'
}
export const BMI_TEXT: Record<BmiBand, string> = {
  low: 'Bajo para tu altura. No conviene comer menos; consultá con un profesional.',
  normal: 'En el rango habitual para tu altura.',
  high: 'Por encima del rango habitual. Si entrenás hace tiempo puede ser músculo: el IMC no lo distingue. La cintura y el espejo dicen más.',
  very_high: 'Bastante por encima del rango habitual. Conviene hacerlo con un profesional.',
}
/** Peso que corresponde a un IMC de 18,5 a 25 para esa altura, en kg enteros. */
export const usualWeight = (cm: number): [number, number] => [Math.ceil(18.5 * (cm / 100) ** 2), Math.floor(25 * (cm / 100) ** 2)]

/** Gasto en reposo (Mifflin-St Jeor). Sin sexo indicado, el punto medio de las dos fórmulas. */
export function restingKcal(kg: number, p: Pick<BodyProfile, 'heightCm' | 'sex'>, age: number): number {
  return 10 * kg + 6.25 * p.heightCm - 5 * age + (p.sex === 'm' ? 5 : p.sex === 'f' ? -161 : -78)
}

/** Lo que gastás por día según la fórmula. */
export function estimatedSpend(kg: number, p: BodyProfile, age: number, trainingDays: number): number {
  return restingKcal(kg, p, age) * (ACTIVITY[p.activity].factor + TRAIN_FACTOR * Math.min(7, trainingDays))
}

/** Tu gasto real: lo que comés menos lo que el cambio de peso dice que sobró o faltó. null si no cierra con la fórmula (más de 40 % de diferencia). */
export function measuredSpend(kcal: number, rateKg: number, estimate: number): number | null {
  const real = kcal - (rateKg * KCAL_PER_KG) / 7
  return Math.abs(real - estimate) > estimate * 0.4 ? null : real
}

export interface Macros {
  goal: NutriGoal
  kcal: number
  protein: number
  fat: number
  carbs: number
  fiber: number
  /** El recorte quedó limitado por el piso de calorías. */
  floored: boolean
}

const to = (step: number, x: number) => Math.round(x / step) * step

/** Menos que esto no se propone: el gasto en reposo, y nunca menos de 1500 kcal (1200 en mujeres). */
export function kcalFloor(resting: number, sex: BodyProfile['sex']): number {
  return Math.ceil(Math.max(resting, sex === 'f' ? 1200 : 1500) / 50) * 50
}

export function macrosFor(goal: NutriGoal, i: { kg: number; heightCm: number; spend: number; floor: number }): Macros {
  const rule = GOAL_RULE[goal]
  const want = to(50, i.spend * (1 + rule.pct))
  const floored = rule.pct < 0 && want < i.floor
  const kcal = floored ? i.floor : want
  const kg = Math.min(i.kg, BMI_CAP * (i.heightCm / 100) ** 2)
  const protein = to(5, kg * rule.protein)
  const fat = to(5, Math.max(kg * rule.fat, (kcal * 0.2) / 9))
  return { goal, kcal, protein, fat, carbs: Math.max(0, to(5, (kcal - protein * 4 - fat * 9) / 4)), fiber: to(5, (kcal / 1000) * 14), floored }
}

/** Objetivos que se ofrecen: con peso bajo para la altura, ninguno que recorte. */
export function goalsFor(bmiValue: number): NutriGoal[] {
  return NUTRI_GOALS.filter((g) => bmiValue >= NO_DEFICIT_BMI || GOAL_RULE[g].pct >= 0)
}

/** Con qué objetivo arranca la pantalla: la fase de tu bloque; sin fase, algo prudente según el peso y la altura. */
export function startingGoal(phase: Phase | undefined, bmiValue: number): NutriGoal {
  const g: NutriGoal = phase === 'bulk' ? 'muscle' : phase === 'cut' ? 'fat' : phase === 'maintain' ? 'maintain' : bmiValue < NO_DEFICIT_BMI ? 'muscle' : bmiValue >= 25 ? 'recomp' : 'maintain'
  return goalsFor(bmiValue).includes(g) ? g : 'maintain'
}

/** Fase del bloque con la que cada objetivo es coherente (D-140): el ajuste semanal de calorías sigue a la fase. */
export const GOAL_PHASE: Record<NutriGoal, Phase> = { muscle: 'bulk', recomp: 'maintain', maintain: 'maintain', fat: 'cut' }

/** Porciones de referencia, valores aproximados. */
export const FOODS: { title: string; items: [string, string][] }[] = [
  { title: 'Proteína', items: [['150 g de pollo o carne magra, ya cocidos', '~40 g'], ['1 lata de atún al natural (120 g)', '~28 g'], ['3 huevos', '~19 g'], ['1 plato de lentejas cocidas (200 g)', '~18 g'], ['1 vaso de leche (250 ml)', '~8 g']] },
  { title: 'Carbohidratos', items: [['1 plato de arroz o fideos cocidos (200 g)', '~55 g'], ['1 papa grande hervida (250 g)', '~50 g'], ['50 g de avena', '~30 g'], ['2 rebanadas de pan', '~28 g'], ['1 banana', '~25 g']] },
  { title: 'Grasas', items: [['1 cucharada de aceite', '~14 g'], ['30 g de maní o nueces', '~16 g'], ['Media palta', '~15 g'], ['3 huevos', '~15 g']] },
]
