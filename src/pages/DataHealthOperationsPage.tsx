import { DeferredDetails } from '../components/ui/deferred-details'
import { FeatureDetails, FeatureSection } from '../components/FeatureSection'
import { DatabaseZap, Download, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { userMessage } from '../utils/userMessage'
import { clearUserPaymentAttempts } from '../utils/paymentAttempt'
import { NotificationSettings } from '../components/finance/NotificationSettings'
import { AutomationCoveragePanel } from '../components/finance/AutomationCoveragePanel'
import { ClientErrorsPanel } from '../components/finance/ClientErrorsPanel'
import { SmsLogPanel } from '../components/finance/SmsLogPanel'
import { Alert } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { Card as SurfaceCard, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  buildBackupPayload,
  downloadBackupFile,
  parseBackup,
  restoreBackup,
  type ParsedBackup,
} from '../utils/backup'
import {
  fetchDataHealthRows,
  resetUserFinanceData,
} from '../data/repositories/dataHealthRepo'
import { downloadDataCsv } from './DataHealth.actions'
import { recordUsage } from '../lib/usageTelemetry'
import { usageSourceFrom } from '../utils/usageStatistics'
import { isMissingSupabaseCapabilityError, missingSupabaseCapabilityMessage } from '../utils/supabaseErrors'
import {
  ResetDataModal,
  RestoreBackupModal,
} from './DataHealthPage.components'

export function DataHealthOperationsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const location = useLocation()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [resetConfirm, setResetConfirm] = useState('')
  const [resetting, setResetting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [csvExporting, setCsvExporting] = useState(false)
  const [restoreParsed, setRestoreParsed] = useState<ParsedBackup | null>(null)
  const [restoreConfirm, setRestoreConfirm] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [restoreStep, setRestoreStep] = useState('')
  const restoreFileRef = useRef<HTMLInputElement>(null)

  async function handleFullExport() {
    setExporting(true)
    setError('')
    const source = location.hash === '#yedek' ? usageSourceFrom(location.state, 'maintenance') : 'maintenance'
    recordUsage(user?.id, { kind: 'attempted', subject: 'backup', source })
    try {
      const { payload, totalRows } = await buildBackupPayload()
      downloadBackupFile(payload)
      recordUsage(user?.id, { kind: 'completed', subject: 'backup' })
      setMessage(`Tam yedek indirildi (${totalRows} kayıt).`)
    } catch (exportError) {
      recordUsage(user?.id, { kind: 'failed', subject: 'backup' })
      setError(exportError instanceof Error ? exportError.message : 'Yedek alınamadı.')
    } finally {
      setExporting(false)
    }
  }

  async function handleCsvExport() {
    setCsvExporting(true)
    setError('')
    try {
      const result = await fetchDataHealthRows()
      if (!result.ok) {
        setError(result.error.message ?? 'Kontrol verisi CSV için kayıtlar yüklenemedi.')
        return
      }
      downloadDataCsv(result.data)
      setMessage('Kontrol verisi CSV indirildi.')
    } catch (csvError) {
      setError(csvError instanceof Error ? csvError.message : 'Kontrol verisi CSV alınamadı.')
    } finally {
      setCsvExporting(false)
    }
  }

  function handleRestoreFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    void file.text().then(
      (text) => {
        try {
          setRestoreConfirm('')
          setRestoreParsed(parseBackup(text))
        } catch (parseError) {
          setError(parseError instanceof Error ? parseError.message : 'Yedek dosyası okunamadı.')
        }
      },
      () => setError('Dosya okunamadı.'),
    )
  }

  async function handleRestore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!restoreParsed) return
    if (!user) {
      setError('Oturum bulunamadı.')
      return
    }
    const normalizedConfirm = restoreConfirm.trim().toLocaleUpperCase('tr-TR')
    if (normalizedConfirm !== 'YÜKLE' && normalizedConfirm !== 'YUKLE') {
      setError('Geri yüklemek için onay alanına YÜKLE yazmalısın.')
      return
    }

    setRestoring(true)
    setError('')
    setMessage('')

    try {
      setRestoreStep('Mevcut veri yedekleniyor')
      const { payload } = await buildBackupPayload()
      downloadBackupFile(payload, 'financeproject-restore-oncesi')

      await restoreBackup(restoreParsed, user.id, (progress) => setRestoreStep(progress.step))
      clearUserPaymentAttempts(user.id)

      setRestoreParsed(null)
      setRestoreConfirm('')
      setMessage(`Yedek geri yüklendi (${restoreParsed.totalRows} kayıt).`)
    } catch (restoreError) {
      setError(
        restoreError instanceof Error
          ? `${userMessage(restoreError.message)} - İşlem öncesi yedeğin "restore-oncesi" dosyasında saklı.`
          : 'Geri yükleme başarısız.',
      )
    } finally {
      // Geri yükleme kısmen tamamlanmış olabilir; eski kart detay cache'i kalmasın.
      await queryClient.invalidateQueries()
      setRestoring(false)
      setRestoreStep('')
    }
  }

  async function handleResetAllData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedConfirm = resetConfirm.trim().toLocaleUpperCase('tr-TR')
    if (normalizedConfirm !== 'SİL' && normalizedConfirm !== 'SIL') {
      setError('Tüm veriyi silmek için onay alanına SİL yazmalısın.')
      return
    }

    setResetting(true)
    setError('')
    setMessage('')

    try {
      const { payload, totalRows } = await buildBackupPayload()
      downloadBackupFile(payload, 'financeproject-sifirlama-oncesi')

      const resetError = await resetUserFinanceData()
      if (!resetError.ok) {
        setError(
          isMissingSupabaseCapabilityError(resetError.error)
            ? missingSupabaseCapabilityMessage('Sıfırlama altyapısı', resetError.error)
            : resetError.error.message ?? 'Tüm veri silinemedi.',
        )
        return
      }

      setResetConfirm('')
      if (user) clearUserPaymentAttempts(user.id)
      await queryClient.invalidateQueries()
      setResetOpen(false)
      setMessage(`Tüm finans verisi silindi. Sıfırlama öncesi JSON yedek indirildi (${totalRows} kayıt).`)
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Sıfırlama öncesi yedek alınamadı. Veri silinmedi.')
    } finally {
      setResetting(false)
    }
  }

  const topic = location.hash === '#sms' ? '#otomasyon' : ['#yedek', '#bildirimler', '#otomasyon'].includes(location.hash) ? location.hash : ''
  const operationBusy = exporting || csvExporting || resetting || restoring

  return (
    <>
      <section className="space-y-4">
        {message ? <Alert variant="success" role="status">{message}</Alert> : null}
        {error && !resetOpen && !restoreParsed ? <Alert variant="destructive" role="alert">{error}</Alert> : null}

        <nav aria-label="Ayar konuları" className="grid gap-2 sm:grid-cols-3">
          {[
            ['#yedek', 'Verilerim', 'Yedek al veya geri yükle'],
            ['#bildirimler', 'Bildirimler', 'Ne zaman haber alacağını seç'],
            ['#otomasyon', 'Otomasyon', 'SMS ve hata kayıtlarını incele'],
          ].map(([hash, title, hint]) => (
            <Link key={hash} to={hash} aria-current={location.hash === hash ? 'location' : undefined}
              className="rounded-xl border border-line bg-raised p-3 text-sm hover:border-primary aria-[current=location]:border-primary">
              <strong className="block text-primary">{title} →</strong>{hint}
            </Link>
          ))}
        </nav>
        {topic && <Link to={location.pathname} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">← Tüm ayarlar</Link>}
        <FeatureSection id="yedek" className={topic && topic !== '#yedek' ? 'hidden' : undefined}>
          <SurfaceCard>
            <CardHeader>
              <CardTitle><h2>Yedek ve geri yükleme</h2></CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-line">
              <div className="grid items-center gap-3 pb-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <h3 className="text-sm font-semibold">Tam yedek al</h3>
                  <p className="mt-1 text-sm text-ink-muted">Finans kayıtlarını geri yüklenebilir bir JSON dosyası olarak indir.</p>
                </div>
                <Button type="button" onClick={() => void handleFullExport()} disabled={operationBusy}>
                  <Download aria-hidden="true" />
                  {exporting ? 'Yedek alınıyor…' : 'JSON yedek'}
                </Button>
              </div>
              <div className="grid items-center gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <h3 className="text-sm font-semibold">Mevcut kayıtları değiştir</h3>
                  <p className="mt-1 text-sm text-ink-muted">Bir JSON yedeği seç ve geri yüklemeden önce içeriğini kontrol et.</p>
                </div>
                <Button type="button" variant="outline" onClick={() => restoreFileRef.current?.click()} disabled={operationBusy}>
                  <Upload aria-hidden="true" />
                  Yedekten geri yükle
                </Button>
                <input ref={restoreFileRef} type="file" accept="application/json,.json" onChange={handleRestoreFile} className="hidden" aria-label="Geri yüklenecek yedek dosyasını seç" />
              </div>
              <div className="grid items-center gap-3 pt-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <h3 className="text-sm font-semibold">Kontrol kayıtlarını dışa aktar</h3>
                  <p className="mt-1 text-sm text-ink-muted">İncelemek için seçili kontrol kayıtlarını bir tablo dosyası olarak indir.</p>
                </div>
                <Button type="button" variant="outline" onClick={() => void handleCsvExport()} disabled={operationBusy}>
                  <Download aria-hidden="true" />
                  {csvExporting ? 'CSV hazırlanıyor…' : 'Kontrol verisi CSV'}
                </Button>
              </div>
            </CardContent>
          </SurfaceCard>
        </FeatureSection>

        <div hidden={!!topic && topic !== '#bildirimler'}>
          <FeatureDetails id="bildirimler" summary="Bildirim ayarları" className="rounded-xl border border-line bg-raised px-4" summaryClassName="min-h-11 cursor-pointer py-3 font-semibold"><div className="pb-4"><NotificationSettings /></div></FeatureDetails>
        </div>
        <div hidden={!!topic && topic !== '#otomasyon'}>
          <FeatureDetails id="otomasyon" summary="Otomasyon ve teşhis" className="rounded-xl border border-line bg-raised px-4" summaryClassName="min-h-11 cursor-pointer py-3 font-semibold"><div className="space-y-4 pb-4"><SmsLogPanel key={location.key} expanded={topic === '#otomasyon'} selected={new URLSearchParams(location.search).get('sms')} /><AutomationCoveragePanel /><ClientErrorsPanel /></div></FeatureDetails>
        </div>
        {!topic && <DeferredDetails summary="Verileri sıfırlama" className="mt-6 rounded-xl border border-destructive/20 bg-raised px-4" summaryClassName="min-h-11 cursor-pointer py-3 font-semibold text-destructive">
          <div className="space-y-3 pb-4">
            <p className="text-sm text-ink-muted">Tüm finans kayıtları silinir. Silme işlemi başlamadan önce tam JSON yedeği indirilir.</p>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setError('')
                setResetConfirm('')
                setResetOpen(true)
              }}
              disabled={operationBusy}
            >
              <DatabaseZap aria-hidden="true" />
              Tüm veriyi sil
            </Button>
          </div>
        </DeferredDetails>}
      </section>

      <ResetDataModal
        open={resetOpen}
        onClose={() => { setResetOpen(false); setError('') }}
        resetConfirm={resetConfirm}
        onResetConfirmChange={setResetConfirm}
        resetting={resetting}
        error={error}
        onSubmit={handleResetAllData}
      />

      <RestoreBackupModal
        restoreParsed={restoreParsed}
        restoring={restoring}
        restoreConfirm={restoreConfirm}
        onRestoreConfirmChange={setRestoreConfirm}
        restoreStep={restoreStep}
        error={error}
        onClose={() => { if (!restoring) { setRestoreParsed(null); setError('') } }}
        onSubmit={handleRestore}
      />
    </>
  )
}
