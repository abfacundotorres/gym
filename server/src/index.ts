import { handle, type Env } from './api'

// Cloudflare solo admite funciones o manejadores exportados en el archivo de entrada: la API vive en `api.ts`.
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname.startsWith('/api')) return handle(req, env)
    return env.ASSETS ? ((await env.ASSETS.fetch(req.url)) as unknown as Response) : new Response('No existe', { status: 404 })
  },
}
