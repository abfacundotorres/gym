import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { exportBackup, markBackupDone, needsBackupReminder } from '../../data/backup'
import { getDB, SETTINGS_KEY } from '../../data/db'
import { canShareFiles, downloadText, shareTextFile } from '../../lib/download'
import { fileStamp } from '../../lib/format'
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

  async function download() {
    const backup = await exportBackup(db)
    downloadText(`gym-backup-${fileStamp()}.json`, JSON.stringify(backup, null, 1), 'application/json')
    await markBackupDone(db)
    setMsg('Copia guardada. Guardala también fuera del celu (Drive, correo).')
  }
  async function share() {
    const backup = await exportBackup(db)
    const r = await shareTextFile(`gym-backup-${fileStamp()}.json`, JSON.stringify(backup, null, 1), 'application/json')
    if (r === 'shared') {
      await markBackupDone(db)
      setMsg('Copia enviada. Guardala en un lugar fuera del celu (Drive, correo).')
    } else if (r === 'failed') setMsg('No se pudo compartir. Probá con descargar.')
  }

  return (
    <Card className="space-y-2" aria-label="Copia de seguridad">
      <p className="eyebrow text-slate-400">Copia de seguridad</p>
      {needsBackupReminder(data.lastBackupAt, data.times) ? (
        <>
          <p className="text-sm">Hay sesiones sin respaldar. Los datos están solo en este celu: si lo perdés o borrás el navegador, se pierden.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={() => void download()}>Descargar copia</Button>
            {canShareFiles() && <Button onClick={() => void share()}>Compartir…</Button>}
          </div>
        </>
      ) : null}
      {msg && <p role="status" className="text-sm text-slate-400">{msg}</p>}
    </Card>
  )
}
