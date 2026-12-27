import { Bell, BellOff, BellRing, Send } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { Button } from '../ui/button'
import { Card as SurfaceCard, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Select } from '../ui/input'
import {
  currentPushUnavailableReason,
  getCurrentPushEndpoint,
  getPushPermission,
  isSubscribedOnThisDevice,
  subscribeToPush,
  unsubscribeFromPush,
} from '../../lib/pushClient'
import { sendTestPushNotification } from '../../services/pushNotifications'
import {
  fetchLastNotification,
  fetchAutomationHealth,
  type AutomationHealth,
  fetchNotificationPreferences,
  upsertNotificationPreferences,
  type NotificationLogEntry,
} from '../../data/repositories/notificationPreferencesRepo'
import {
  DAILY_PUSH_HOUR,
  DEFAULT_NOTIFICATION_PREFERENCES,
  quietHoursMuteDailyPush,
  type NotificationTypeKey,
} from '../../utils/notificationPreferences'
import { formatDate } from '../../utils/date'

type PrefFlags = {
  payments_enabled: boolean
  loans_enabled: boolean
  statements_enabled: boolean
  weekly_enabled: boolean
  cars_enabled: boolean
  provisions_enabled: boolean
  goals_enabled: boolean
  sms_alerts_enabled: boolean
  quiet_hours_start: number | null
  quiet_hours_end: number | null
}

const TYPE_TOGGLES: { key: NotificationTypeKey; label: string; hint: string }[] = [
  { key: 'cars_enabled', label: 'Araç bakım & yenileme', hint: 'Tarihli araç işlerine 7 gün kala' },
  { key: 'payments_enabled', label: 'Ödeme vadeleri ve takip', hint: 'Planlı ödeme, kişisel borç vadesi, eksik otomatik hareket ve geciken iade' },
  { key: 'loans_enabled', label: 'Kredi taksitleri', hint: 'Yarın vadesi gelen kredi taksitleri' },
  { key: 'statements_enabled', label: 'Ekstre kesimi ve son ödeme', hint: 'Kesim makbuzu; açık ekstreye 3 gün kala, vade günü ve gecikme' },
  { key: 'weekly_enabled', label: 'Haftalık özet ve banka kontrolü', hint: 'Pazartesi özeti ve bakiyeleri karşılaştırma hatırlatması' },
  { key: 'provisions_enabled', label: 'Bekleyen provizyonlar', hint: 'Taksit onayı hatırlatması + kesimde ekstre dışında kalacak provizyon uyarısı' },
  { key: 'goals_enabled', label: 'Hedefe aylık ayırma', hint: 'Ay başında kovaya ayırma yapılmadıysa hatırlat' },
  { key: 'sms_alerts_enabled', label: 'SMS otomasyonu uyarısı', hint: 'İşlenemeyen banka SMS’i olursa günlük tek uyarı' },
]

const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  card_statement_due: 'Açık ekstre son ödeme',
  personal_debt_due: 'Kişisel borç vadesi',
  expected_payment_missing: 'Beklenen otomatik hareket',
  refund_expected: 'Beklenen iade',
  car_reminder_due_7d: 'Araç bakım / yenileme',
  payment_due_tomorrow: 'Ödeme vadesi',
  loan_installment_due_tomorrow: 'Kredi taksiti',
  card_statement_cut_3d: 'Ekstre kesimi',
  weekly_summary: 'Haftalık özet',
  reconciliation_stale_weekly: 'Banka karşılaştırma hatırlatması',
  provision_installment_pending: 'Provizyon taksit onayı',
  provision_statement_cut_risk: 'Provizyon ekstre riski',
  goal_contribution_due: 'Hedefe aylık ayırma',
  card_statement_cut_receipt: 'Ekstre kesim makbuzu',
  sms_failure_daily: 'SMS otomasyonu uyarısı',
  test: 'Test bildirimi',
}

const HOURS = Array.from({ length: 24 }, (_, i) => i)

/**
 * "Bildirimler" ayar kartı (roadmap Y1 + v1.1). Bu cihazı Web Push'a abone eder;
 * ayrıca tür bazlı aç/kapa, sessiz saatler ve son gönderim durumunu yönetir.
 * Gönderim zamanlanmış edge fonksiyonu (push-notify) tarafından yapılır ve bu
 * tercihlere uyar.
 */
export function NotificationSettings() {
  const { user } = useAuth()
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [prefs, setPrefs] = useState<PrefFlags>(DEFAULT_NOTIFICATION_PREFERENCES)
  const [lastNotif, setLastNotif] = useState<NotificationLogEntry | null>(null)
  const [health, setHealth] = useState<AutomationHealth | null>(null)
  const [healthError, setHealthError] = useState(false)
  const [savingPref, setSavingPref] = useState(false)

  const refresh = useCallback(async () => {
    if (!user) {
      setSubscribed(false)
      setChecked(true)
      return
    }

    try {
      setSubscribed(await isSubscribedOnThisDevice(user.id))
    } catch (e) {
      setSubscribed(false)
      setError(e instanceof Error ? e.message : 'Bildirim aboneliği kontrol edilemedi.')
    } finally {
      setChecked(true)
    }
  }, [user])

  const loadPrefs = useCallback(async () => {
    if (!user) return
    const [prefResult, lastResult, healthResult] = await Promise.all([fetchNotificationPreferences(), fetchLastNotification(), fetchAutomationHealth()])
    setHealth(healthResult.ok ? healthResult.data : null)
    setHealthError(!healthResult.ok)
    if (prefResult.ok && prefResult.data) {
      const row = prefResult.data
      setPrefs({
        payments_enabled: row.payments_enabled,
        loans_enabled: row.loans_enabled,
        statements_enabled: row.statements_enabled,
        weekly_enabled: row.weekly_enabled,
        cars_enabled: row.cars_enabled,
        goals_enabled: row.goals_enabled,
        // Kolon yeni: migration'dan önceki satırlarda undefined gelebilir.
        provisions_enabled: row.provisions_enabled ?? true,
        sms_alerts_enabled: row.sms_alerts_enabled ?? true,
        quiet_hours_start: row.quiet_hours_start,
        quiet_hours_end: row.quiet_hours_end,
      })
    }
    if (lastResult.ok) setLastNotif(lastResult.data)
  }, [user])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
    void loadPrefs()
  }, [refresh, loadPrefs])

  const unavailableReason = currentPushUnavailableReason()
  const permission = getPushPermission()
  const blocked = permission === 'denied'

  const savePrefs = useCallback(async (next: PrefFlags) => {
    if (!user) return
    const previous = prefs
    setPrefs(next)
    setSavingPref(true)
    setError(null)
    const result = await upsertNotificationPreferences(user.id, next)
    setSavingPref(false)
    if (!result.ok) {
      setPrefs(previous)
      setError(result.error.message ?? 'Bildirim tercihleri kaydedilemedi.')
    }
  }, [user, prefs])

  const toggle = useCallback(async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (subscribed) {
        await unsubscribeFromPush(user.id)
        setInfo('Bu cihazda bildirimler kapatıldı.')
      } else {
        await subscribeToPush(user.id)
        setInfo('Bu cihaz bildirimlere abone edildi. Test bildirimi gönderebilirsin.')
      }
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bildirim ayarı değiştirilemedi. Bağlantını kontrol edip tekrar dene.')
    } finally {
      setBusy(false)
    }
  }, [user, subscribed, refresh])

  const sendTest = useCallback(async () => {
    if (!user) return
    setTesting(true)
    setError(null)
    setInfo(null)

    try {
      const synced = await isSubscribedOnThisDevice(user.id)
      setSubscribed(synced)
      if (!synced) throw new Error('Önce bu cihazda bildirimleri açmalısın.')

      const result = await sendTestPushNotification(await getCurrentPushEndpoint())
      setInfo(
        result.deviceDeliveries > 1
          ? `Test bildirimi gönderildi (${result.deviceDeliveries} cihaz teslimi).`
          : 'Test bildirimi gönderildi. Birkaç saniye içinde görünmeli.',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Test bildirimi gönderilemedi.')
    } finally {
      setTesting(false)
    }
  }, [user])

  const httpStatus = health?.scheduler?.last_http_status
  const lastControlOk = httpStatus != null && httpStatus >= 200 && httpStatus < 300
  const automationStatus = user ? (
    <div className="space-y-1 rounded-xl border border-line-strong p-3 text-xs text-ink-muted" aria-live="polite">
      <p className="font-semibold text-ink">Otomasyon durumu</p>
      <p>Gün içinde 15 dakikada bir kontrol edilir; cihazda gösterilme zamanı değişebilir.</p>
      {healthError ? <p className="text-warning">Otomasyon durumu alınamadı. Daha sonra tekrar kontrol et.</p> : null}
      {health ? <>
        <p>{!health.scheduler ? 'Zamanlayıcı henüz yapılandırılmadı.' : !health.scheduler.last_dispatched_at ? 'İlk zamanlayıcı kontrolü bekleniyor.' : `Son zamanlayıcı çağrısı: ${new Date(health.scheduler.last_dispatched_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}`}</p>
        {health.scheduler?.stale ? <p className="text-warning">Zamanlayıcı kontrolü gecikmiş olabilir.</p> : null}
        {health.scheduler?.last_success_at ? <p>Son başarılı bildirim kontrolü: {new Date(health.scheduler.last_success_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}</p> : null}
        {health.scheduler?.last_http_status != null ? <p className={lastControlOk ? '' : 'text-warning'}>{lastControlOk ? 'Son tamamlanan bildirim kontrolü başarılı.' : 'Son tamamlanan bildirim kontrolü başarısız.'}</p> : null}
        {health.maintenance ? <p className={health.maintenance.ok ? '' : 'text-warning'}>{health.maintenance.ok ? 'Son kart bakımı başarılı.' : `Kart bakımında ${health.maintenance.errors} hata var.`}</p> : <p>Kart bakımı için henüz sonuç yok.</p>}
        {health.maintenance?.last_success_at ? <p>Son başarılı kart bakımı: {new Date(health.maintenance.last_success_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}</p> : null}
        {health.unknown_deliveries > 0 ? <p className="text-warning">{health.unknown_deliveries} bildirimin teslim sonucu belirsiz; aynı bildirim otomatik yinelenmez.</p> : null}
        {health.retry_deliveries > 0 ? <p>{health.retry_deliveries} cihaz teslimi yeniden denenecek.</p> : null}
        {health.failed_deliveries > 0 ? <p className="text-warning">{health.failed_deliveries} cihaz teslimi başarısız. Cihaz iznini kontrol edip test bildirimi deneyebilirsin.</p> : null}
      </> : null}
      <Button variant="ghost" size="sm" disabled={savingPref} onClick={() => void loadPrefs()}>Durumu yenile</Button>
    </div>
  ) : null

  // Desteklenmeyen ortamda kartı GİZLEME — sebebini söyle. En sık vaka iPhone:
  // Safari sekmesinde Web Push yoktur, yalnız ana ekrana eklenmiş PWA'da vardır.
  if (unavailableReason) {
    return (
      <SurfaceCard>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <BellOff className="h-5 w-5" /> Bildirimler
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unavailableReason === 'ios-needs-install' ? (
            <p className="text-sm text-ink-muted">
              iPhone/iPad'de bildirimler yalnız <strong>ana ekrana eklenmiş</strong> uygulamada çalışır. Safari'de
              paylaş düğmesi → <strong>Ana Ekrana Ekle</strong> de, sonra uygulamayı ana ekrandaki simgesinden aç —
              bu kart burada açılabilir hâle gelir.
            </p>
          ) : unavailableReason === 'unsupported-browser' ? (
            <p className="text-sm text-ink-muted">
              Bu tarayıcı Web Push'u desteklemiyor. Chrome, Edge veya ana ekrana eklenmiş uygulama üzerinden dene.
            </p>
          ) : (
            <p className="text-sm text-ink-muted">
              Bildirim anahtarı (VAPID) bu sürümde tanımlı değil, gönderim yapılamaz.
            </p>
          )}
          {automationStatus}
        </CardContent>
      </SurfaceCard>
    )
  }

  const quietOn = prefs.quiet_hours_start != null && prefs.quiet_hours_end != null

  return (
    <SurfaceCard>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bell className="h-5 w-5" /> Bildirimler
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-ink-muted">
          Ekstre kesim tarihi, yaklaşan ödeme günleri ve haftalık özet için bu cihaza
          bildirim gönderilsin. Tutarlar ve adlar bildirimde görünmez. İstediğin zaman kapatabilirsin.
        </p>

        {blocked ? (
          <p className="flex items-center gap-2 text-sm text-warning">
            <BellOff className="h-4 w-4" /> Bildirim izni tarayıcıda engellenmiş. Site
            ayarlarından izni açman gerekiyor.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button onClick={toggle} disabled={busy || testing || !checked} variant={subscribed ? 'outline' : 'default'}>
              {subscribed ? (
                <>
                  <BellOff className="mr-2 h-4 w-4" /> Bu cihazda bildirimleri kapat
                </>
              ) : (
                <>
                  <BellRing className="mr-2 h-4 w-4" /> Bu cihazda bildirimleri aç
                </>
              )}
            </Button>
            {subscribed ? (
              <Button onClick={() => void sendTest()} disabled={busy || testing || !checked} variant="secondary">
                <Send className="mr-2 h-4 w-4" />
                {testing ? 'Test gönderiliyor...' : 'Test bildirimi gönder'}
              </Button>
            ) : null}
          </div>
        )}

        {user ? (
          <div className="space-y-3 border-t border-line-strong pt-3">
            <p className="text-sm font-semibold text-ink">Hangi bildirimler gelsin?</p>
            <div className="grid gap-2">
              {TYPE_TOGGLES.map(({ key, label, hint }) => {
                const on = prefs[key]
                return (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={label}
                    disabled={savingPref}
                    onClick={() => void savePrefs({ ...prefs, [key]: !on })}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line-strong bg-raised px-3 py-2.5 text-left transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:opacity-60"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{label}</span>
                      <span className="block text-xs text-ink-muted">{hint}</span>
                    </span>
                    <span
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${on ? 'bg-primary' : 'bg-page-foreground/30'}`}
                    >
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="rounded-xl border border-line-strong bg-raised px-3 py-2.5">
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-ink">Sessiz saatler</span>
                <input
                  type="checkbox"
                  checked={quietOn}
                  disabled={savingPref}
                  onChange={(e) =>
                    void savePrefs({
                      ...prefs,
                      quiet_hours_start: e.target.checked ? 22 : null,
                      quiet_hours_end: e.target.checked ? 8 : null,
                    })
                  }
                  className="size-4 accent-primary"
                  aria-label="Sessiz saatleri aç"
                />
              </label>
              {quietOn ? (
                <div className="mt-2 flex items-center gap-2 text-sm">
                  <Select
                    value={String(prefs.quiet_hours_start ?? 22)}
                    onChange={(e) => void savePrefs({ ...prefs, quiet_hours_start: Number(e.target.value) })}
                    className="w-20"
                    aria-label="Sessiz saat başlangıcı"
                  >
                    {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                  </Select>
                  <span className="text-ink-muted">–</span>
                  <Select
                    value={String(prefs.quiet_hours_end ?? 8)}
                    onChange={(e) => void savePrefs({ ...prefs, quiet_hours_end: Number(e.target.value) })}
                    className="w-20"
                    aria-label="Sessiz saat bitişi"
                  >
                    {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                  </Select>
                  <span className="text-xs text-ink-muted">arası bildirim gönderilmez.</span>
                </div>
              ) : null}
              {quietOn && quietHoursMuteDailyPush(prefs.quiet_hours_start, prefs.quiet_hours_end) ? (
                <p className="mt-2 text-xs font-medium text-warning">
                  Günlük kontrol {String(DAILY_PUSH_HOUR).padStart(2, '0')}:00'den sonra başlar.
                  Bu saat sessiz aralıkta: uygun adaylar sessiz saat bittikten sonraki kontrolde yeniden değerlendirilir.
                </p>
              ) : null}
            </div>

            <p className="text-xs text-ink-muted">
              {lastNotif
                ? `Son gönderilen: ${NOTIFICATION_TYPE_LABELS[lastNotif.notification_type] ?? lastNotif.notification_type} · ${formatDate(lastNotif.sent_at.slice(0, 10))}`
                : 'Henüz bildirim gönderilmedi.'}
            </p>
            {automationStatus}
          </div>
        ) : null}

        {subscribed && !blocked ? (
          <p className="text-xs text-ink-muted">Bu cihaz bildirimlere abone.</p>
        ) : null}
        {info ? <p className="text-sm text-success">{info}</p> : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </CardContent>
    </SurfaceCard>
  )
}
