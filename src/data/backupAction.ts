import { canShareFiles, downloadText, shareTextFile } from '../lib/download'
import { fileStamp } from '../lib/format'
import { exportBackup, markBackupDone } from './backup'
import type { GymDB } from './db'

export type OneTapResult = 'shared' | 'downloaded' | 'cancelled'

export interface BackupIO {
  canShare: () => boolean
  share: typeof shareTextFile
  download: typeof downloadText
  stamp: () => string
}
const REAL: BackupIO = { canShare: canShareFiles, share: shareTextFile, download: downloadText, stamp: fileStamp }

/**
 * Backup con un toque (D-128): arma la copia y abre el menú de compartir del sistema (Drive, correo, WhatsApp); si el navegador no puede
 * compartir archivos, o falla, la descarga. Solo cuenta como hecho si salió: compartida o descargada, no si cerraste el menú.
 * Hay que llamarla desde un toque (el navegador lo exige para compartir).
 */
export async function backupOneTap(db: GymDB, io: BackupIO = REAL): Promise<OneTapResult> {
  const text = JSON.stringify(await exportBackup(db), null, 1)
  const name = `gym-backup-${io.stamp()}.json`
  if (io.canShare()) {
    const r = await io.share(name, text, 'application/json')
    if (r === 'shared') {
      await markBackupDone(db)
      return 'shared'
    }
    if (r === 'cancelled') return 'cancelled'
  }
  io.download(name, text, 'application/json')
  await markBackupDone(db)
  return 'downloaded'
}

export const ONE_TAP_MSG: Record<OneTapResult, string | null> = {
  shared: 'Copia enviada. Guardala fuera del celu (Drive, correo).',
  downloaded: 'Copia descargada. Pasala también fuera del celu (Drive, correo).',
  cancelled: null,
}
