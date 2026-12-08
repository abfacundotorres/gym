/**
 * Factores del día (D-95): cosas que no son sueño ni energía en la escala pero cambian cómo conviene entrenar.
 * Criterios míos, sin validar: ninguno baja la carga por sí solo; los que importan no suben carga, y estar enfermo además saca una serie.
 */
export const FACTORS = ['slept_badly', 'heat', 'stress', 'underfed', 'sick', 'alcohol'] as const
export type Factor = (typeof FACTORS)[number]

export const FACTOR_LABEL: Record<Factor, string> = {
  slept_badly: 'Dormí mal',
  heat: 'Hace mucho calor',
  stress: 'Estrés o mal día',
  underfed: 'Comí poco',
  sick: 'Enfermo',
  alcohol: 'Tomé alcohol anoche',
}

/** Qué se le dice a quien lo marca, en la pantalla previa. */
export const FACTOR_HINT: Record<Factor, string> = {
  slept_badly: 'No se suben cargas: mismo peso y mismas reps que la última vez.',
  heat: 'Mismas cargas. Descansá un poco más entre series (30 s) y tomá agua; el calor suele subir la fatiga.',
  stress: 'No se suben cargas: mismo peso y mismas reps que la última vez.',
  underfed: 'No se suben cargas. Si podés, comé algo liviano antes de empezar.',
  sick: 'No se suben cargas y una serie menos por ejercicio. Con fiebre o malestar fuerte, mejor descansar.',
  alcohol: 'No se suben cargas: el sueño y la recuperación suelen estar peor al día siguiente.',
}

export interface FactorEffect {
  /** Hoy no se suben cargas: mismo peso y mismas reps. */
  hold: boolean
  /** Una serie menos sugerida por ejercicio. */
  fewer: boolean
  /** Más descanso entre series. */
  heat: boolean
}

export function factorEffect(factors?: readonly Factor[]): FactorEffect {
  const f = new Set(factors ?? [])
  return {
    hold: f.has('slept_badly') || f.has('stress') || f.has('underfed') || f.has('alcohol') || f.has('sick'),
    fewer: f.has('sick'),
    heat: f.has('heat'),
  }
}

/** Texto para "los factores de hoy" en una lista corta. */
export function factorsText(factors: readonly Factor[]): string {
  return FACTORS.filter((f) => factors.includes(f)).map((f) => FACTOR_LABEL[f].toLowerCase()).join(', ')
}
