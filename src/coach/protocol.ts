import { z } from 'zod'
import { exercise, planDay, session } from '../data/schemas'

/** Contrato entre la app y el servidor (C-01). Lo usan los dos lados: el servidor valida todo lo que entra. */

/** Sesiones por pedido: una sesión pesa unos pocos KB. */
export const SYNC_BATCH = 25
export const MAX_BODY = 1_000_000

const name = z.string().trim().min(1).max(60)

export const coachPlan = z.object({
  days: z.array(planDay.extend({ name: z.string().max(60), items: planDay.shape.items.min(1).max(20) })).min(1).max(7),
  /** Los ejercicios que nombra el plan, para que el alumno los tenga aunque sean del entrenador. */
  exercises: z.array(exercise).max(200),
}).superRefine((p, ctx) => {
  const ids = new Set(p.exercises.map((e) => e.id))
  for (const d of p.days) for (const i of d.items) for (const id of [i.exerciseId, ...i.alt]) if (!ids.has(id)) ctx.addIssue({ code: 'custom', message: `Falta el ejercicio ${id}` })
  if (new Set(p.days.map((d) => d.weekday)).size !== p.days.length) ctx.addIssue({ code: 'custom', message: 'Dos días del plan caen el mismo día de la semana' })
})
export type CoachPlan = z.infer<typeof coachPlan>

export const linkRequest = z.object({ code: z.string().min(1).max(40) })
export const athleteRequest = z.object({ name })
export const trainerRequest = z.object({ name, maxAthletes: z.number().int().min(1).max(500), paidUntil: z.number().int().nullable().optional() })
export const trainerPatch = z.object({ active: z.boolean().optional(), maxAthletes: z.number().int().min(1).max(500).optional(), paidUntil: z.number().int().nullable().optional() })
export const syncRequest = z.object({
  /** Versión del plan del entrenador que el alumno está usando (0 = ninguna). */
  applied: z.number().int().min(0),
  /** Última versión que el celular ya bajó: si hay una más nueva, vuelve en la respuesta. */
  known: z.number().int().min(0),
  exercises: z.array(exercise).max(500).optional(),
  sessions: z.array(session.extend({ id: z.string().min(1).max(80), status: z.literal('finished') })).max(SYNC_BATCH),
})
export type SyncRequest = z.infer<typeof syncRequest>
export type WireSession = SyncRequest['sessions'][number]
export type WireExercise = CoachPlan['exercises'][number]

export interface LinkResponse { token: string; role: 'trainer' | 'athlete'; name: string; trainerName: string }
export interface SyncResponse { trainerName: string; access: { active: boolean; until: number }; plan?: { version: number; body: CoachPlan } }
export interface RestoreResponse { exercises: WireExercise[]; sessions: WireSession[] }
export interface AthleteRow {
  id: string
  name: string
  connected: boolean
  lastSeen: number | null
  planVersion: number
  planApplied: number
  lastDate: string | null
  /** Sesiones de los últimos 7 días y si en alguna marcó molestia o dolor. */
  week: number
  pain: boolean
}
export interface AthletesResponse { name: string; /** Solo si ya venció y corre la gracia: cuándo venció y cuándo se corta. */ overdue: { since: number; cutoff: number } | null; maxAthletes: number; athletes: AthleteRow[] }
export interface AthleteDetail { athlete: AthleteRow; plan: CoachPlan | null; exercises: WireExercise[]; sessions: WireSession[] }
export interface CodeResponse { id: string; code: string; expiresAt: number }
