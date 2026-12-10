import { useLiveQuery } from 'dexie-react-hooks'
import { getDB } from '../../data/db'
import { useExerciseMap, useSettings } from '../../data/hooks'
import { blockGoal, keyExerciseIds, type GoalStatus } from '../../engine/blockGoals'
import { num } from '../../engine/format'
import { exposuresOf } from '../../engine/history'
import type { Mesocycle, PlanDay } from '../../engine/types'
import { Card } from '../../ui/Button'

const STATUS: Record<GoalStatus, { label: string; cls: string }> = {
  ahead: { label: 'adelantado', cls: 'text-accent' },
  on: { label: 'en camino', cls: 'text-accent' },
  behind: { label: 'atrasado', cls: 'text-amber-300' },
  unknown: { label: 'sin datos este bloque', cls: 'text-slate-400' },
}

/** Metas de e1RM del bloque para los ejercicios clave (D-110), con cómo vas contra el camino a la meta. Sin historial suficiente no aparece. */
export function BlockGoals({ meso, week, planDays }: { meso: Mesocycle; week: number; planDays: PlanDay[] }) {
  const settings = useSettings()
  const exercises = useExerciseMap()
  const sessions = useLiveQuery(() => getDB().sessions.where('status').equals('finished').toArray())
  if (!exercises || !sessions) return null
  const ids = keyExerciseIds(planDays.flatMap((d) => d.items.map((i) => i.exerciseId)), exercises, (id) => exposuresOf(sessions, id).length)
  const goals = ids.flatMap((id) => {
    const ex = exercises.get(id)!
    const g = blockGoal(ex, exposuresOf(sessions, id), settings.kgPerBrick, meso, week, meso.phase)
    return g ? [{ ex, g }] : []
  })
  if (!goals.length) return null
  return (
    <Card className="space-y-2">
      <h2 className="font-semibold">Metas del bloque</h2>
      <p className="text-xs text-slate-400">e1RM estimado (Epley, kg comparables) según tu ritmo de los bloques anteriores, con tope de +5 %. Es una referencia, no una obligación.</p>
      <ul className="space-y-2 text-sm">
        {goals.map(({ ex, g }) => (
          <li key={ex.id}>
            <p className="flex items-baseline gap-2">
              <span className="flex-1 font-medium">{ex.name}</span>
              <span className={`text-xs font-medium ${STATUS[g.status].cls}`}>{STATUS[g.status].label}</span>
            </p>
            <p className="text-xs text-slate-300">
              {g.pace > 0 ? `Meta ${num(Math.round(g.goal * 10) / 10)} kg (+${num(Math.round(g.pace * 1000) / 10)} %)` : `Meta: mantener ${num(Math.round(g.goal * 10) / 10)} kg`}
              {' · '}partís de {num(Math.round(g.start * 10) / 10)} · esta semana {num(Math.round(g.expected * 10) / 10)}{g.current != null ? ` · vas por ${num(Math.round(g.current * 10) / 10)}` : ''}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
