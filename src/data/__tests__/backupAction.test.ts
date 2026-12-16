import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { backupOneTap, ONE_TAP_MSG, type BackupIO } from '../backupAction'
import { getSettings } from '../backup'
import { createDB, type GymDB } from '../db'

let n = 0
const dbs: GymDB[] = []
afterEach(async () => { for (const db of dbs.splice(0)) await db.delete() })

function setup(canShare: boolean, shareResult: 'shared' | 'cancelled' | 'failed') {
  const db = createDB(`onetap-${n++}`)
  dbs.push(db)
  const calls = { share: [] as string[], download: [] as string[] }
  const io: BackupIO = {
    canShare: () => canShare,
    share: async (name) => { calls.share.push(name); return shareResult },
    download: (name) => { calls.download.push(name) },
    stamp: () => 'T',
  }
  return { db, io, calls }
}

describe('backup con un toque (D-128)', () => {
  it('comparte y marca el backup hecho', async () => {
    const { db, io, calls } = setup(true, 'shared')
    expect(await backupOneTap(db, io)).toBe('shared')
    expect(calls).toEqual({ share: ['gym-backup-T.json'], download: [] })
    expect((await getSettings(db)).lastBackupAt).not.toBeNull()
  })
  it('si cerrás el menú no descarga ni cuenta como hecho', async () => {
    const { db, io, calls } = setup(true, 'cancelled')
    expect(await backupOneTap(db, io)).toBe('cancelled')
    expect(calls.download).toEqual([])
    expect((await getSettings(db)).lastBackupAt).toBeNull()
  })
  it('si compartir falla, descarga', async () => {
    const { db, io, calls } = setup(true, 'failed')
    expect(await backupOneTap(db, io)).toBe('downloaded')
    expect(calls.download).toEqual(['gym-backup-T.json'])
    expect((await getSettings(db)).lastBackupAt).not.toBeNull()
  })
  it('si el navegador no puede compartir archivos, descarga sin intentar compartir', async () => {
    const { db, io, calls } = setup(false, 'shared')
    expect(await backupOneTap(db, io)).toBe('downloaded')
    expect(calls).toEqual({ share: [], download: ['gym-backup-T.json'] })
  })
  it('hay mensaje para compartida y descargada, y ninguno para cancelada', () => {
    expect(ONE_TAP_MSG.shared).toBeTruthy()
    expect(ONE_TAP_MSG.downloaded).toBeTruthy()
    expect(ONE_TAP_MSG.cancelled).toBeNull()
  })
})
