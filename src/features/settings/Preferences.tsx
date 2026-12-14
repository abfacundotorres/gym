import { useState } from 'react'
import { getSettings } from '../../data/backup'
import { getDB, SETTINGS_KEY } from '../../data/db'
import { useSettings } from '../../data/hooks'
import { DEFAULT_WARMUP_REST_SEC, MAX_WARMUP_REST_SEC } from '../../engine/rest'
import type { Settings } from '../../engine/types'
import { THEMES } from '../../lib/themes'
import { Chip } from '../../ui/Stepper'

async function update(p: Partial<Settings>) {
  const db = getDB()
  await db.settings.put({ key: SETTINGS_KEY, value: { ...(await getSettings(db)), ...p } })
}

export function Preferences() {
  const settings = useSettings()
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  return (
    <div className="space-y-4 rounded-2xl bg-surface p-4 text-sm">
      <div role="group" aria-label="Tema" className="space-y-2">
        <span>Tema</span>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((t) => {
            const on = settings.theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                aria-label={t.label}
                onClick={() => void update({ theme: t.id })}
                className={`flex min-h-11 flex-col items-stretch gap-1.5 rounded-xl p-1.5 text-center text-xs ${on ? 'ring-2 ring-accent' : 'ring-1 ring-line'}`}
              >
                <span aria-hidden="true" className="flex h-9 items-end gap-1 rounded-lg p-1.5" style={{ background: t.swatch.bg }}>
                  <span className="h-full flex-1 rounded-md" style={{ background: t.swatch.surface }} />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.swatch.accent }} />
                </span>
                <span className={on ? 'font-semibold text-accent' : 'text-slate-300'}>{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1">
          Modo esencial
          <span className="block text-xs text-slate-400">En la sesión solo ves lo que cambia una decisión: sin avisos de patrones, sueño, poco tiempo ni aclaraciones de esfuerzo.</span>
        </span>
        <Chip active={settings.essential === true} onClick={() => void update({ essential: settings.essential === true ? undefined : true })}>
          {settings.essential === true ? 'Activo' : 'Activar'}
        </Chip>
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1">
          Aviso de fin de descanso
          <span className="block text-xs text-slate-400">Vibración y beep siempre; notificación si das permiso.</span>
        </span>
        {perm === 'granted' ? (
          <span className="text-xs text-accent">Notificaciones activas</span>
        ) : perm === 'denied' ? (
          <span className="text-xs text-slate-400">Bloqueadas en el navegador</span>
        ) : perm === 'unsupported' ? (
          <span className="text-xs text-slate-400">No disponibles</span>
        ) : (
          <Chip active={false} onClick={() => void Notification.requestPermission().then(setPerm)}>Activar</Chip>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1">
          Descanso entre aproximaciones
          <span className="block text-xs text-slate-400">Segundos; 0 = sin temporizador. Una pauta general: corto, lo justo para sentirte listo.</span>
        </span>
        <input
          key={settings.warmupRestSec ?? 'def'}
          aria-label="Descanso entre aproximaciones (s)"
          inputMode="numeric"
          defaultValue={String(settings.warmupRestSec ?? DEFAULT_WARMUP_REST_SEC)}
          onBlur={(e) => {
            const v = Number(e.target.value.replace(',', '.'))
            if (Number.isInteger(v) && v >= 0 && v <= MAX_WARMUP_REST_SEC) void update({ warmupRestSec: v })
          }}
          className="h-11 w-16 rounded-xl bg-bg text-center tabular-nums ring-1 ring-line"
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1">
          Kg por ladrillo
          <span className="block text-xs text-slate-400">Estimado, no medido. Se usa para e1RM y referencias.</span>
        </span>
        <input
          key={settings.kgPerBrick}
          aria-label="Kg por ladrillo"
          inputMode="decimal"
          defaultValue={String(settings.kgPerBrick).replace('.', ',')}
          onBlur={(e) => {
            const v = Number(e.target.value.replace(',', '.'))
            if (Number.isFinite(v) && v > 0) void update({ kgPerBrick: v })
          }}
          className="h-11 w-16 rounded-xl bg-bg text-center tabular-nums ring-1 ring-line"
        />
      </div>
    </div>
  )
}
