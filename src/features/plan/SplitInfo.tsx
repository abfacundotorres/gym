import { zoneFrequency, ZONES, type Split } from '../../engine/splits'

const days = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** "4 días · Pecho 2× · Espalda 2× · Pierna 2×" */
export function splitLine(s: Split): string {
  const f = zoneFrequency(s)
  return [days(s.templates.length), ...ZONES.map((z) => `${z} ${f[z]}×`)].join(' · ')
}

/** A favor, en contra y para quién es un plan prearmado (D-138). */
export function SplitInfo({ split }: { split: Split }) {
  const list = (title: string, mark: string, items: string[]) => (
    <div className="space-y-1">
      <p className="eyebrow text-slate-400">{title}</p>
      <ul className="space-y-1 text-sm">
        {items.map((t) => <li key={t} className="flex gap-2"><span aria-hidden="true" className="w-3 shrink-0 text-slate-400">{mark}</span><span>{t}</span></li>)}
      </ul>
    </div>
  )
  return (
    <div className="space-y-3">
      {list('A favor', '+', split.pros)}
      {list('En contra', '−', split.cons)}
      <p className="text-sm"><span className="text-slate-400">Para quién: </span>{split.fits}</p>
    </div>
  )
}
