import { getLink } from './link'

export class ApiError extends Error {
  /** 0 = no hubo respuesta (sin conexión). */
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const token = init.token ?? getLink()?.token
  let res: Response
  try {
    res = await fetch(`/api/${path}`, {
      method: init.method ?? 'GET',
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}) },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    })
  } catch {
    throw new ApiError(0, 'Sin conexión. Probá de nuevo cuando tengas internet.')
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null
  // Una respuesta que no es de la API (p. ej. el portal de un wifi) cuenta como sin conexión, nunca como "desconectado".
  if (data === null || (!res.ok && typeof data.error !== 'string')) throw new ApiError(0, 'El servidor no respondió. Probá de nuevo en un rato.')
  if (!res.ok) throw new ApiError(res.status, data.error!)
  return data
}

export const errorText = (e: unknown): string => (e instanceof ApiError ? e.message : 'Algo falló. Probá de nuevo.')
