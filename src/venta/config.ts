/**
 * Versión para particulares (C-05): se compila con VITE_VENTA=1. No usa servidor. Los datos del cobro se cargan como variables al publicar,
 * no van en el repo (que es público).
 */
const env = import.meta.env
export const VENTA = env.VITE_VENTA === '1'
/** Nombre visible (C-08). El del ícono y la pestaña está en vite.config.ts. */
export const APP_NAME = VENTA ? 'Gorila' : 'Gym'
/** Precio por mes en pesos. */
export const PRICE = Number(env.VITE_PRECIO) || 8_000
/** Solo números, con código de país (54911…). Vacío = se copia el mensaje. */
export const WHATSAPP = String(env.VITE_WHATSAPP ?? '').replace(/\D/g, '')
/** Link o alias de Mercado Pago. */
export const PAY = String(env.VITE_PAGO ?? '').trim()
/** Link de la suscripción de Mercado Pago (débito automático). Vacío o sin https = no se ofrece. */
export const SUBSCRIPTION = /^https:\/\//.test(String(env.VITE_SUSCRIPCION ?? '').trim()) ? String(env.VITE_SUSCRIPCION).trim() : ''
/** Clave pública con la que se comprueban los códigos (la da el panel). No es secreta. */
export const PUBLIC_KEY = String(env.VITE_CLAVE ?? '').trim()

export const priceText = `$${PRICE.toLocaleString('es-AR')}`
export const waLink = (text: string): string => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`
export const isLink = (s: string): boolean => /^https:\/\//.test(s)
