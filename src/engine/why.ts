import { formatDDMM } from './dates'
import { setsToProgress, type Recommendation } from './progression'

export interface WhyInput {
  rec: Recommendation
  range: [number, number]
  increment: number
  deload: boolean
  light: boolean
  /** Días de pausa si hoy es una vuelta tras una pausa. */
  comebackDays: number | null
  holdReason: 'low' | 'offDay' | 'sore' | 'factor' | null
}

/**
 * "¿Por qué esta sugerencia?" (D-115): la regla que decidió la carga de hoy, en frases cortas. Solo explica lo que
 * `recommend` y la pantalla ya decidieron, no calcula nada nuevo. La primera frase es la regla principal.
 */
export function explainRecommendation(i: WhyInput): string[] {
  const { rec, range } = i
  const n = rec.targets.length
  const out: string[] = []
  const since = rec.basedOn ? ` (${formatDDMM(rec.basedOn)})` : ''

  if (i.deload) out.push(i.light ? 'Semana de deload y este ejercicio venía bien: la mitad de las series con el mismo peso de la última vez.' : 'Semana de deload: menos carga y la mitad de las series. No se aplica la progresión.')
  else if (i.comebackDays != null) out.push(`Hace ${i.comebackDays} días que no entrenás: carga y series reducidas. No se aplica la progresión.`)
  else if (rec.pain) out.push(rec.pain === 'dolor' ? `Hubo dolor la última vez${since}: se baja la carga.` : `Hubo molestia la última vez${since}: se mantiene el peso.`)
  else if (rec.skippedLow?.eased) out.push(`Tu última sesión normal fue hace más de un mes${since}: se arranca un 10 % más abajo, con las mismas reps.`)
  else if (rec.status === 'no_history') out.push('No hay historial de este ejercicio: sin base para sugerir un peso, lo elegís vos.')
  else if (rec.status === 'insufficient') out.push(`La última vez${since} no hubo ${setsToProgress(n)} series válidas al mismo peso: no se sugiere subir hasta tenerlas.`)
  else if (rec.status === 'increase') out.push(`Doble progresión: en la última vez${since} hiciste ${rec.repCap} reps o más en todas las series con el mismo peso, así que se sube un incremento (+${i.increment}) y se vuelve a ${range[0]} reps.`)
  else if (rec.status === 'ready_big_jump') out.push(`Llegaste al tope de ${rec.repCap} reps${since}, pero el próximo salto es de +${rec.bigJumpPct ?? '?'} %: queda a tu decisión.`)
  else if (rec.note === 'spike') out.push(`Subiste muchas reps de golpe con este peso${since}: se repite para confirmarlo antes de seguir.`)
  else if (rec.note === 'rir_defer') out.push(`Llegaste al tope de reps${since} pero sin reservas: se repite el peso y, si lo hacés con margen, la próxima se sube.`)
  else if (rec.note === 'rir_hold') out.push(`Terminaste más cerca del fallo que la meta${since}: se repiten peso y reps.`)
  else if (rec.note === 'rir_fast') out.push(`Te sobraron más reps de las que pedía la meta de esfuerzo${since}: se suman hasta 2 reps por serie.`)
  else if (rec.note === 'rir_discount') out.push(`Cargaste mucha reserva${since}, pero al repetir el peso las reps no subieron: se suma una rep, no dos.`)
  else out.push(`Doble progresión: todavía no llegaste a ${rec.repCap} reps en todas las series${since}, así que mismo peso y una rep más por serie.`)

  if (rec.skippedLow && !i.deload && i.comebackDays == null) out.push(`El ${formatDDMM(rec.skippedLow.date)} fue un día flojo y usaste menos peso: no cuenta como tu nuevo punto de partida.`)
  if (rec.held && !i.deload && i.comebackDays == null) {
    const why = i.holdReason === 'low' ? 'sueño y energía bajos' : i.holdReason === 'offDay' ? 'venís cansado' : i.holdReason === 'sore' ? 'agujetas en el músculo' : i.holdReason === 'factor' ? 'un factor del día' : 'cómo venís hoy'
    out.push(`Hoy no se suben cargas: ${why}.`)
  }
  if (rec.fatigue) out.push('Dos sesiones seguidas con 2 o más series bajo el mínimo de reps: se avisa para que revises la fatiga.')
  return out
}
