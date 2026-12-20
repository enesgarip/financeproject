import { useState } from 'react'
import { Button } from './ui/button'

/** Download is a separate action so the user can verify the file before deletion. */
export function AssetRecovery({ ids, busy, setBusy }: { ids: string[]; busy: boolean; setBusy: (value: boolean) => void }) {
  const [message, setMessage] = useState('')
  async function download() {
    setBusy(true)
    setMessage('Yedek hazırlanıyor…')
    try {
      const { buildBackupPayload, parseBackup, downloadBackupFile } = await import('../utils/backup')
      const { payload } = await buildBackupPayload()
      const backup = parseBackup(payload)
      const assets = new Set(backup.tables.assets?.map(row => row.id))
      if (!ids.every(id => assets.has(id))) throw new Error('missing asset')
      downloadBackupFile(payload, 'silme-oncesi')
      setMessage('Silmeden önce dosyanın indiğini kontrol et. Geri yükleme tüm yedek kapsamını değiştirir.')
    } catch {
      setMessage('Yedek doğrulanamadı. Silmeden önce tekrar dene.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="space-y-1 text-sm">
    <Button type="button" variant="outline" disabled={busy} onClick={() => void download()}>Silmeden önce yedek indir</Button>
    <p className="text-xs text-ink-muted">Tüm finans yedeği şifresiz JSON olarak iner. Dosyayı güvenli bir yerde sakla.</p>
    {message && <p role="status">{message}</p>}
  </div>
}
