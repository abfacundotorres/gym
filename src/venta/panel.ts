import { z } from 'zod'

/** Panel de quien cobra (C-05): la clave privada y los códigos dados viven solo en este dispositivo y en la copia que se descargue. */
const KEY = 'gym.panel'
const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
export const panelSchema = z.object({
  format: z.literal('gym-panel'),
  privateKey: z.object({ kty: z.literal('EC'), crv: z.literal('P-256'), x: z.string(), y: z.string(), d: z.string() }).passthrough(),
  publicKey: z.string().length(104),
  issued: z.array(z.object({ id: z.string().length(8), alias: z.string().max(40), until: iso, on: iso, /** Paga con débito automático. */ auto: z.boolean().optional() })),
})
export type Panel = z.infer<typeof panelSchema>

export function parsePanel(text: string | null): Panel | null {
  try {
    const r = panelSchema.safeParse(JSON.parse(text ?? 'null'))
    return r.success ? r.data : null
  } catch {
    return null
  }
}
export const readPanel = (): Panel | null => parsePanel(localStorage.getItem(KEY))
export const savePanel = (p: Panel): void => localStorage.setItem(KEY, JSON.stringify(p))
/** Uno por número: el último código dado. Los que vencen antes, primero. */
export const withIssued = (p: Panel, i: Panel['issued'][number]): Panel => ({ ...p, issued: [...p.issued.filter((x) => x.id !== i.id), i].sort((a, b) => a.until.localeCompare(b.until)) })
