/** Códigos de conexión: una letra de rol (E = entrenador, A = alumno) y 10 caracteres sin los que se confunden (0/O, 1/I/L). */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_LENGTH = 11

/** Acepta el código como lo peguen: minúsculas, espacios, guiones o el link entero. */
export function normalizeCode(text: string): string {
  const last = text.trim().split('/').pop() ?? ''
  return last.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export const validCode = (code: string): boolean => code.length === CODE_LENGTH && /^[EA]/.test(code) && [...code.slice(1)].every((c) => CODE_ALPHABET.includes(c))

/** A2345-67-89B… en grupos, para leerlo y dictarlo. */
export const prettyCode = (code: string): string => `${code.slice(0, 3)}-${code.slice(3, 7)}-${code.slice(7)}`
