import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { getDB } from '../data/db'
import { useLink } from './link'
import { sync } from './sync'

/** Sincroniza solo, sin botones: al abrir, al volver a la app, al recuperar internet y cuando cambia una sesión terminada. Sin conexión con un entrenador no hace ningún pedido. */
export function useCoachSync(): void {
  const link = useLink()
  const athlete = link?.role === 'athlete' ? link.token : null
  const applied = link?.applied
  const finished = useLiveQuery(() => (athlete ? getDB().sessions.where('status').equals('finished').toArray() : []), [athlete])

  useEffect(() => {
    if (!athlete || !finished) return
    // Un respiro para no mandar cada toque de una corrección.
    const t = setTimeout(() => void sync(getDB()), 1500)
    return () => clearTimeout(t)
  }, [athlete, finished, applied])

  useEffect(() => {
    if (!athlete) return
    const go = () => { if (document.visibilityState === 'visible') void sync(getDB()) }
    document.addEventListener('visibilitychange', go)
    window.addEventListener('online', go)
    return () => { document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go) }
  }, [athlete])
}
