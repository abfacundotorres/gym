import { useState } from 'react'
import { TermsText } from './TermsPage'

/** Términos y condiciones que se abren en el lugar (C-10): sin cambiar de pantalla no se pierde lo que se estaba haciendo. */
export function TermsToggle({ big = false }: { big?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={big ? 'flex min-h-13 w-full items-center justify-between rounded-2xl bg-surface px-4 text-left font-medium ring-1 ring-line' : 'mx-auto flex min-h-11 items-center px-3 text-xs text-slate-400 underline'}>
        Términos y condiciones{big && <span aria-hidden="true" className="text-slate-400">{open ? '−' : '+'}</span>}
      </button>
      {open && <TermsText />}
    </div>
  )
}
