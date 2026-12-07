import { getDB } from '../../data/db'
import { setFeedback } from '../../data/sessionRepo'
import { PUMP_LABEL, WORK_LABEL } from '../../engine/feedback'
import { MUSCLE_LABELS, type Muscle, type Session } from '../../engine/types'
import { Card } from '../../ui/Button'
import { Chip } from '../../ui/Stepper'

/**
 * Al terminar (D-92): por cada músculo trabajado, cómo fue el pump y cómo se sintió la carga. Un toque cada uno y se puede dejar
 * en blanco. Lo usa la sugerencia de deload (y, más adelante, la de series).
 */
export function FeedbackCard({ session, muscles }: { session: Pick<Session, 'id' | 'feedback'>; muscles: Muscle[] }) {
  if (!muscles.length) return null
  const db = getDB()
  const pick = (m: Muscle, field: 'pump' | 'work', cur: number | undefined, n: 1 | 2 | 3) => void setFeedback(db, session.id, m, field, cur === n ? null : n)
  return (
    <Card className="space-y-3">
      <div>
        <p className="font-medium">¿Cómo te fue en cada músculo?</p>
        <p className="text-xs text-slate-400">Opcional. Ayuda a ver si la carga viene pesada y cuántas series conviene hacer.</p>
      </div>
      <ul className="space-y-3">
        {muscles.map((m) => {
          const f = session.feedback?.[m]
          return (
            <li key={m} role="group" aria-label={`${MUSCLE_LABELS[m]}: cómo te fue`} className="space-y-1.5">
              <p className="text-sm">{MUSCLE_LABELS[m]}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 text-xs text-slate-400">Pump</span>
                {([1, 2, 3] as const).map((n) => (
                  <Chip key={n} compact active={f?.pump === n} label={`${MUSCLE_LABELS[m]}: pump ${PUMP_LABEL[n].toLowerCase()}`} onClick={() => pick(m, 'pump', f?.pump, n)}>{PUMP_LABEL[n]}</Chip>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-12 text-xs text-slate-400">Carga</span>
                {([1, 2, 3] as const).map((n) => (
                  <Chip key={n} compact active={f?.work === n} label={`${MUSCLE_LABELS[m]}: carga ${WORK_LABEL[n].toLowerCase()}`} onClick={() => pick(m, 'work', f?.work, n)}>{WORK_LABEL[n]}</Chip>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
