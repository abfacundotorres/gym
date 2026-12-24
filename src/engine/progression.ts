import { RIR_HARD_GAP, rirGap } from './effort'
import { reportedEasy, rirLooksOptimistic } from './rirTrust'
import { comparableKg } from './load'
import { deloadWeight } from './periodization'
import type { Exercise } from './types'
import type { ExerciseExposure } from './history'
import { progressionWeight, validSets, type ValidSet } from './validity'

export type RecStatus = 'increase' | 'same' | 'ready_big_jump' | 'insufficient' | 'no_history'

export interface Recommendation {
  status: RecStatus
  /** Peso sugerido (unidad del ejercicio). null = sin base, elegir a mano. */
  weight: number | null
  /** Reps objetivo por serie (length = targetSets). */
  targets: number[]
  /** Aviso de fatiga: ≥2 series bajo el mínimo en dos exposiciones seguidas. */
  fatigue: boolean
  /** Con incrementos > 10 % (D-02): % del salto y tope de reps extendido. */
  bigJumpPct?: number
  repCap: number
  message: string
  basedOn: string | null
  /** Día de sueño/energía bajos: se mantiene el peso y no se suma rep ni carga (D-49). */
  held?: boolean
  /** Uso del RIR (D-51): repetir porque llegaste al tope sin reservas, o sumar hasta 2 reps porque te sobró. */
  note?: 'rir_defer' | 'rir_fast' | 'rir_hold' | 'rir_discount' | 'spike'
  /** Molestia o dolor en la última exposición (D-52). */
  pain?: 'molestia' | 'dolor'
  /** Lo último fue un día flojo con menos peso: se partió de la última sesión normal (D-136). `eased`: arrancando más abajo. */
  skippedLow?: { date: string; eased?: boolean }
}

export const MAX_AUTO_JUMP = 0.1
/** Con el mismo peso, un salto de esta cantidad de reps o más en cada serie contra la sesión anterior es un pico (D-94). */
export const SPIKE_REPS = 3

/**
 * Series al mismo peso que alcanzan para decidir la progresión aunque el plan pida más (D-135). Con un plan de 4 a 6 series y 3 hechas,
 * pedirlas todas dejaba la sugerencia en "sin datos suficientes" para siempre.
 */
export const PROGRESSION_SETS = 3
export const setsToProgress = (planned: number): number => Math.min(planned, PROGRESSION_SETS)

/** % de aumento de carga comparable al sumar un incremento. */
export function jumpPct(ex: Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment'>, weight: number, kgPerBrick: number): number {
  const a = comparableKg(ex, weight, kgPerBrick)
  const b = comparableKg(ex, weight + ex.increment, kgPerBrick)
  if (a == null || b == null || a <= 0) return Infinity
  return (b - a) / a
}

/**
 * Pico (D-94): con el mismo peso que la sesión anterior, TODAS las series comparables subieron SPIKE_REPS o más.
 * Una sola sesión así puede ser un buen día; se confirma repitiendo antes de seguir subiendo reps o carga.
 */
export function isSpike(work: ValidSet[], prevWork: ValidSet[]): boolean {
  const n = Math.min(work.length, prevWork.length)
  if (n < 2) return false
  return Array.from({ length: n }, (_, i) => work[i]!.reps - prevWork[i]!.reps).every((d) => d >= SPIKE_REPS)
}

function belowMin(valid: ValidSet[], min: number): number {
  return valid.filter((v) => v.reps < min).length
}

/**
 * Doble progresión (§6.2 con D-01, D-02, D-03). `history` va de la más vieja a la más nueva.
 * Solo mira la última exposición (más la anterior para el aviso de fatiga): no busca hacia atrás
 * una "buena" si la última no sirve.
 */
function baseRecommend(
  ex: Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment' | 'range'>,
  targetSets: number,
  history: ExerciseExposure[],
  opts: { kgPerBrick: number; range?: [number, number] },
): Recommendation {
  const [min, max] = opts.range ?? ex.range
  const last = history.at(-1)
  if (!last) {
    return { status: 'no_history', weight: null, targets: Array(targetSets).fill(min), fatigue: false, repCap: max, message: 'Sin historial: elegí el peso.', basedOn: null }
  }

  const valid = validSets(last.item)
  const need = setsToProgress(targetSets)
  const ww = progressionWeight(valid, need)
  const big = ww != null ? jumpPct(ex, ww, opts.kgPerBrick) : 0
  const extended = ww != null && big > MAX_AUTO_JUMP
  const cap = extended ? max + 3 : max
  const work = ww == null ? [] : valid.filter((v) => v.weight === ww)
  const repsFor = (i: number) => work[i]?.reps ?? work.at(-1)?.reps

  const prev = history.at(-2)
  // RIR de la última serie efectiva al peso de trabajo (D-51); sin dato = sin efecto.
  const lastRir = work.at(-1)?.set.rir
  // Contra la meta de esa sesión (D-91): sin meta se usa el criterio de antes (3 o más de reserva = sobró).
  const gap = rirGap(lastRir, last.targetRir)
  const tooHard = gap != null && gap <= RIR_HARD_GAP
  const prevWork = prev ? validSets(prev.item).filter((v) => v.weight === ww) : []
  const prevAtCap = prevWork.length >= need && prevWork.slice(0, targetSets).every((v) => v.reps >= cap)
  const spike = isSpike(work, prevWork)
  const fatigue = belowMin(valid, min) >= 2 && !!prev && belowMin(validSets(prev.item), min) >= 2

  if (work.length < need) {
    // Sin datos suficientes: no se sugiere subida. Peso: el de trabajo, o el más alto registrado como referencia.
    const ref = ww ?? maxWeight(last.item.sets.filter((s) => s.type === 'W').map((s) => s.weight))
    return {
      status: 'insufficient',
      weight: ref,
      targets: Array.from({ length: targetSets }, (_, i) => {
        const r = repsFor(i)
        return r == null ? min : Math.min(cap, r + 1)
      }),
      fatigue,
      repCap: cap,
      message: 'Sin datos suficientes',
      basedOn: last.date,
    }
  }

  const allAtCap = work.slice(0, targetSets).every((v) => v.reps >= cap)
  if (allAtCap && !extended && spike && !prevAtCap) {
    // Pico (D-94): llegaste al tope de golpe, repetí para confirmar antes de subir.
    return {
      status: 'same',
      weight: ww,
      targets: Array(targetSets).fill(cap),
      fatigue: false,
      repCap: cap,
      note: 'spike',
      message: 'Mismo peso: subiste muchas reps de golpe, repetí para confirmarlo',
      basedOn: last.date,
    }
  }
  if (allAtCap && !extended && (lastRir === 0 || tooHard) && !prevAtCap) {
    // Primera vez que llegás al tope y fue al fallo: repetí para llegar con margen. Si lo repetís, se sube.
    return {
      status: 'same',
      weight: ww,
      targets: Array(targetSets).fill(cap),
      fatigue: false,
      repCap: cap,
      note: 'rir_defer',
      message: tooHard && lastRir !== 0 ? 'Mismo peso: llegaste al tope más cerca del fallo que la meta' : 'Mismo peso: llegaste al tope sin reservas',
      basedOn: last.date,
    }
  }
  if (allAtCap && !extended) {
    return {
      status: 'increase',
      weight: ww! + ex.increment,
      targets: Array(targetSets).fill(min),
      fatigue: false,
      repCap: cap,
      message: `Subí a ${ww! + ex.increment}`,
      basedOn: last.date,
    }
  }
  if (allAtCap && extended) {
    const pct = Math.round(big * 100)
    return {
      status: 'ready_big_jump',
      weight: ww,
      targets: Array(targetSets).fill(cap),
      fatigue: false,
      bigJumpPct: pct,
      repCap: cap,
      message: `Listo para subir (+${pct} %), confirmá vos`,
      basedOn: last.date,
    }
  }
  const easy = !fatigue && !spike && reportedEasy(lastRir, last.targetRir)
  // Cruce con las repeticiones (D-106): si tus RIR altos no se reflejaron en reps, el "fácil" se toma con un punto de descuento.
  const discounted = easy && rirLooksOptimistic(history, need) && !reportedEasy(lastRir == null ? undefined : lastRir - 1, last.targetRir)
  const fast = easy && !discounted
  const hold = !fatigue && !fast && !spike && tooHard
  return {
    status: 'same',
    weight: ww,
    targets: Array.from({ length: targetSets }, (_, i) => Math.min(cap, repsFor(i)! + (fast ? 2 : hold || spike ? 0 : 1))),
    fatigue,
    ...(extended ? { bigJumpPct: Math.round(big * 100) } : {}),
    ...(spike ? { note: 'spike' as const } : fast ? { note: 'rir_fast' as const } : discounted ? { note: 'rir_discount' as const } : hold ? { note: 'rir_hold' as const } : {}),
    repCap: cap,
    message: fatigue
      ? 'Mismo peso. Dos sesiones flojas: considerá bajar 5-10 % o revisar la fatiga.'
      : spike
        ? 'Mismo peso y reps: subiste muchas de golpe, repetí para confirmarlo'
        : fast
        ? 'Mismo peso, sumá hasta 2 reps'
        : hold
          ? 'Mismo peso y reps: terminaste más cerca del fallo que la meta'
          : 'Mismo peso, sumá una rep',
    basedOn: last.date,
  }
}

function maxWeight(ws: (number | null)[]): number | null {
  const xs = ws.filter((w): w is number => w != null)
  return xs.length ? Math.max(...xs) : null
}

/**
 * Igual que la doble progresión, pero con `hold` (sueño/energía bajos) no se sube carga ni se suma una rep:
 * se mantiene el peso de trabajo y se repite lo de la última vez. Sin historial suficiente no cambia nada.
 */
export function recommend(
  ex: Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment' | 'range'>,
  targetSets: number,
  history: ExerciseExposure[],
  opts: { kgPerBrick: number; range?: [number, number]; hold?: boolean; holdMessage?: string },
): Recommendation {
  const rec = baseRecommend(ex, targetSets, history, opts)
  const pain = history.at(-1)?.item.pain
  if (pain) return painAdjust(ex, rec, history.at(-1)!, pain, opts.kgPerBrick)
  if (!opts.hold || (rec.status !== 'increase' && rec.status !== 'same' && rec.status !== 'ready_big_jump')) return rec
  const last = history.at(-1)
  const valid = last ? validSets(last.item) : []
  const need = setsToProgress(targetSets)
  const ww = progressionWeight(valid, need)
  if (ww == null) return rec
  const reps = valid.filter((v) => v.weight === ww).map((v) => Math.min(rec.repCap, v.reps))
  if (reps.length < need) return rec
  const { bigJumpPct: _b, note: _n, ...rest } = rec
  return {
    ...rest,
    status: 'same',
    weight: ww,
    targets: Array.from({ length: targetSets }, (_, i) => reps[i] ?? reps.at(-1)!),
    fatigue: false,
    held: true,
    message: opts.holdMessage ?? 'Hoy mantené el peso: sueño y energía bajos',
  }
}

/**
 * Molestia o dolor la última vez (D-52), por encima del día bajo: no se sube ni se suma una rep.
 * Molestia: mismo peso. Dolor: −10 % de la carga. Sin series válidas solo se marca el aviso.
 */
function painAdjust(
  ex: Pick<Exercise, 'unit' | 'barKg' | 'sledKg' | 'increment' | 'range'>,
  rec: Recommendation,
  last: ExerciseExposure,
  pain: 'molestia' | 'dolor',
  kgPerBrick: number,
): Recommendation {
  const marked = { ...rec, pain }
  if (rec.status !== 'increase' && rec.status !== 'same' && rec.status !== 'ready_big_jump') return marked
  const valid = validSets(last.item)
  const n = rec.targets.length
  const need = setsToProgress(n)
  const ww = progressionWeight(valid, need)
  if (ww == null) return marked
  const reps = valid.filter((v) => v.weight === ww).map((v) => Math.min(rec.repCap, v.reps))
  if (reps.length < need) return marked
  const { bigJumpPct: _b, note: _n, ...rest } = rec
  return {
    ...rest,
    status: 'same',
    weight: pain === 'dolor' ? deloadWeight(ex, ww, kgPerBrick) : ww,
    targets: Array.from({ length: n }, (_, i) => reps[i] ?? reps.at(-1)!),
    fatigue: false,
    pain,
    message: pain === 'dolor' ? 'Hubo dolor la última vez: bajá la carga' : 'Hubo molestia la última vez: mantené el peso',
  }
}
