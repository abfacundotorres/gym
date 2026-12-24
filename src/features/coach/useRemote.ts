import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, errorText } from '../../coach/api'
import { getLink } from '../../coach/link'

/** Datos del servidor para las pantallas del entrenador: se piden al entrar y al volver a la app. */
export function useRemote<T>(path: string): { data: T | null; error: string; reload: () => void } {
  const [state, setState] = useState<{ path: string; data: T | null; error: string }>({ path, data: null, error: '' })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])
  useEffect(() => {
    let live = true
    // Sin cuenta de entrenador no se hace ningún pedido.
    const req = getLink()?.role === 'trainer' ? api<T>(path) : Promise.reject(new ApiError(403, 'Esta parte es para entrenadores.'))
    req.then(
      (data) => { if (live) setState({ path, data, error: '' }) },
      (e: unknown) => { if (live) setState((s) => ({ path, data: s.path === path ? s.data : null, error: errorText(e) })) },
    )
    return () => { live = false }
  }, [path, tick])
  useEffect(() => {
    const go = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', go)
    return () => document.removeEventListener('visibilitychange', go)
  }, [reload])
  return { data: state.path === path ? state.data : null, error: state.error, reload }
}
