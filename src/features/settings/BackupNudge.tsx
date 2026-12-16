import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { needsBackupReminder } from '../../data/backup'
import { backupOneTap, ONE_TAP_MSG } from '../../data/backupAction'
import { getDB, SETTINGS_KEY } from '../../data/db'
import { Button, Card } from '../../ui/Button'

/** Al terminar una sesión (D-98): si hay sesiones sin respaldar, ofrece guardar la copia ahí mismo. No hay backup automático: el navegador pide un toque. */
export function BackupNudge() {
  const db = getDB()
  const data = useLiveQuery(async () => ({
    lastBackupAt: (await db.settings.get(SETTINGS_KEY))?.value.lastBackupAt ?? null,
    times: (await db.sessions.toArray()).filter((s) => s.source === 'app' && s.finishedAt != null).map((s) => s.finishedAt!),
  }))
  const [msg, setMsg] = useState<string | null>(null)
  if (!data) return null
  if (!needsBackupReminder(data.lastBackupAt, data.times) && !msg) return null

  async function save() {
    const m = ONE_TAP_MSG[await backupOneTap(db)]
    if (m) setMsg(m)
  }

  return (
    <Card className="space-y-2" aria-label="Copia de seguridad">
      <p className="eyebrow text-slate-400">Copia de seguridad</p>
      {needsBackupReminder(data.lastBackupAt, data.times) ? (
        <>
          <p className="text-sm">Hay sesiones sin respaldar. Los datos están solo en este celu: si lo perdés o borrás el navegador, se pierden.</p>
          <Button variant="primary" className="w-full" onClick={() => void save()}>Guardar copia ahora</Button>
        </>
      ) : null}
      {msg && <p role="status" className="text-sm text-slate-400">{msg}</p>}
    </Card>
  )
}
