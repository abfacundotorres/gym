import { describe, expect, it } from 'vitest'
import fixture from '../../data/__fixtures__/seed.fixture.json'
import { seedSchema } from '../../data/schemas'
import { seedToData } from '../../data/seedImport'
import { FEEDBACK_MIN_SETS, HEAVY_MIN_ANSWERS, HEAVY_SHARE, HEAVY_WINDOW, feedbackMuscles, heavyShare } from '../feedback'
import { deloadSuggestion } from '../periodization'
import type { Exercise, Muscle, MuscleFeedback, Session, SetEntry } from '../types'

const data = seedToData(seedSchema.parse(fixture), 0)
const ex = new Map(data.exercises.map((e) => [e.id, e])) as Map<string, Exercise>
let n = 0
const W = (weight: number, reps: number): SetEntry => ({ id: `s${n++}`, type: 'W', weight, reps })
const sess = (date: string, items: Session['items'], extra: Partial<Session> = {}): Session => ({
  id: `x-${date}-${n++}`, date, planDayId: 'p', mesocycleId: null, note: '', startedAt: 1, finishedAt: 2, status: 'finished', source: 'app', items, exerciseIds: items.map((i) => i.exerciseId), ...extra,
})
const fb = (works: (1 | 2 | 3)[]): Partial<Record<Muscle, MuscleFeedback>> => {
  const muscles: Muscle[] = ['chest', 'lats', 'quads', 'biceps', 'triceps']
  return Object.fromEntries(works.map((w, i) => [muscles[i]!, { work: w }]))
}

describe('feedback después de la sesión (D-92)', () => {
  it('se pregunta por los músculos con al menos 2 series, el más trabajado primero', () => {
    expect(FEEDBACK_MIN_SETS).toBe(2)
    const s = sess('2026-11-09', [
      { exerciseId: 'incline_db_press', sets: [W(25, 8), W(25, 8), W(25, 8)] },
      { exerciseId: 'curl_incline_db', sets: [W(15, 10)] },
    ])
    const ms = feedbackMuscles(s, ex)
    expect(ms[0]).toBe('chest')
    expect(ms).not.toContain('biceps') // una sola serie
  })
  it('sin series efectivas no pregunta nada', () => {
    expect(feedbackMuscles(sess('2026-11-09', [{ exerciseId: 'incline_db_press', sets: [] }]), ex)).toEqual([])
  })

  describe('señal de carga pesada', () => {
    const withFb = (date: string, works: (1 | 2 | 3)[]) => sess(date, [], { feedback: fb(works) })
    it('exige un mínimo de respuestas en las últimas sesiones', () => {
      expect([HEAVY_WINDOW, HEAVY_MIN_ANSWERS, HEAVY_SHARE]).toEqual([3, 4, 0.5])
      expect(heavyShare([withFb('2026-11-02', [3, 3, 3])])).toBeNull() // 3 respuestas
      expect(heavyShare([])).toBeNull()
    })
    it('la parte que es "pesada", mirando solo las últimas 3 sesiones con feedback', () => {
      const old = withFb('2026-10-01', [1, 1, 1, 1, 1])
      const rs = [withFb('2026-11-02', [3, 3]), withFb('2026-11-04', [3, 2]), withFb('2026-11-06', [1, 1]), old]
      expect(heavyShare(rs)).toBe(3 / 6) // las más viejas quedan afuera
    })
    it('una sesión sin terminar o sin feedback no cuenta', () => {
      const s = [withFb('2026-11-06', [3, 3, 3, 3]), { ...withFb('2026-11-07', [1, 1, 1, 1]), status: 'in_progress' as const }, sess('2026-11-08', [])]
      expect(heavyShare(s)).toBe(1)
    })
    it('dispara la sugerencia de deload con la mitad o más pesada, y no con menos', () => {
      const heavy = [withFb('2026-11-02', [3, 3]), withFb('2026-11-04', [3, 1])]
      const r = deloadSuggestion([], ex, heavy, 4.2)
      expect(r.reasons).toEqual(['workload'])
      expect(r.heavyShare).toBe(0.75)
      const light = [withFb('2026-11-02', [3, 2]), withFb('2026-11-04', [2, 1]), withFb('2026-11-06', [1, 2])]
      expect(deloadSuggestion([], ex, light, 4.2).reasons).toEqual([])
    })
  })
})
