import type { ThemeId } from '../engine/types'
import { VENTA } from '../venta/config'

/** Temas elegibles (D-101). `swatch` es la vista previa en Ajustes; un test la compara con los colores de src/index.css. */
export interface ThemeDef {
  id: ThemeId
  label: string
  mode: 'dark' | 'light'
  swatch: { bg: string; surface: string; accent: string }
}

/** Oscuro y Claro con el naranja de Gorila (C-08). */
export const BRAND_ACCENT: Partial<Record<ThemeId, string>> = { dark: '#ff6400', light: '#a83a00' }

const ALL: ThemeDef[] = [
  { id: 'dark', label: 'Oscuro', mode: 'dark', swatch: { bg: '#07090c', surface: '#11151b', accent: '#c8f43a' } },
  { id: 'light', label: 'Claro', mode: 'light', swatch: { bg: '#f4f6f8', surface: '#ffffff', accent: '#3f6212' } },
  { id: 'midnight', label: 'Medianoche', mode: 'dark', swatch: { bg: '#060a14', surface: '#0e1526', accent: '#5ec8ff' } },
  { id: 'amber', label: 'Ámbar', mode: 'dark', swatch: { bg: '#0b0907', surface: '#16120d', accent: '#ffb02e' } },
  { id: 'forest', label: 'Bosque', mode: 'dark', swatch: { bg: '#060c09', surface: '#0e1813', accent: '#6ee7a0' } },
  { id: 'violet', label: 'Violeta', mode: 'dark', swatch: { bg: '#0a0711', surface: '#130f1e', accent: '#c4a1ff' } },
  { id: 'rose', label: 'Rosa', mode: 'dark', swatch: { bg: '#0e0709', surface: '#1a0f13', accent: '#ff7aa8' } },
  { id: 'contrast', label: 'Alto contraste', mode: 'dark', swatch: { bg: '#000000', surface: '#0a0a0a', accent: '#ffee00' } },
  { id: 'paper', label: 'Papel', mode: 'light', swatch: { bg: '#f6f1e7', surface: '#fffdf8', accent: '#8a4b08' } },
]
export const THEMES = VENTA ? ALL.map((t) => ({ ...t, swatch: { ...t.swatch, accent: BRAND_ACCENT[t.id] ?? t.swatch.accent } })) : ALL

export const themeDef = (id: string | null | undefined): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0]!
