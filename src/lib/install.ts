/** ¿La app corre instalada (pantalla de inicio) y no en una pestaña del navegador? */
export function isInstalled(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export const isIOS = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent)
