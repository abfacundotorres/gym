import { useEffect } from 'react'
import { useSettings } from '../data/hooks'
import { themeDef } from './themes'

const KEY = 'gym.theme'

/** Aplica el tema antes del primer render (evita el destello), con lo último guardado en este dispositivo. */
export function applyStoredTheme() {
  let theme: string | null = null
  try { theme = localStorage.getItem(KEY) } catch { /* sin storage */ }
  setTheme(themeDef(theme).id)
}

function setTheme(id: string) {
  const t = themeDef(id)
  const root = document.documentElement
  root.classList.toggle('dark', t.mode === 'dark')
  // Los dos temas de siempre no necesitan atributo: son los valores base del CSS.
  if (t.id === 'dark' || t.id === 'light') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', t.id)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.swatch.bg)
  try { localStorage.setItem(KEY, t.id) } catch { /* sin storage */ }
}

/** Sincroniza el tema con Ajustes (que viaja en el backup). */
export function useTheme() {
  const { theme } = useSettings()
  useEffect(() => setTheme(theme), [theme])
}
