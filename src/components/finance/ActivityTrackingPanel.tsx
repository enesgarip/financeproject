import { StatementDetails, AutomationHistory } from './ReliabilityDetails'
import { useMemo, useState } from 'react'
import { FeatureSection } from '../FeatureSection'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useActivityTracking } from '../../app/useActivityTracking'
import { useFinanceSnapshot } from '../../app/useFinanceSnapshot'
import { useForeignCardSms } from '../../app/useForeignCardSms'
import { acknowledgeActivity, setActivityReview } from '../../data/repositories/activityTrackingRepo'
import type { Result } from '../../data/result'
import type { ReviewItem } from '../../types/activityTracking'
import { monthlyReview, movementHints, balanceExplanations, buildActivityReviewItems, recentActivity, reviewIsHidden, trackingToday, weeklyFingerprint, weeklyTrackingKey } from '../../utils/activityTracking'
import { formatDate } from '../../utils/date'
import { equalsTL, toTL } from '../../utils/money'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { Button } from '../ui/button'
import { QueryError } from '../ui/query-error'
import { DeferredDetails } from '../ui/deferred-details'
import { RefundTrackingPanel } from './RefundTrackingPanel'

const steps = [
  { id: 'movements', label: 'Hareketler ve iadeler' },
  { id: 'dues', label: 'Yaklaşan ve geciken vadeler' },
  { id: 'accounts', label: 'Banka karşılaştırması' },
] as const

/** Özet ve Hesaplar aynı kullanıcıya ait takip cache'ini paylaşır. */
export function ActivityTrackingPanel({ compact = false }: { compact?: boolean }) {
  const tracking = useActivityTracking()
  const [params] = useSearchParams()
  const snapshot = useFinanceSnapshot()
  const foreign = useForeignCardSms()
  const { formatAmount, maskText } = useBalancePrivacy()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const { hash, key } = useLocation()
  const [reviewFilter, setReviewFilter] = useState<{ key: string; checked: boolean }>()
  const showReviewed = reviewFilter?.key === key ? reviewFilter.checked : hash === '#incelenenler'
  const [selectedStep, setSelectedStep] = useState<ReviewItem['group'] | null>(null)
  async function write(action: () => Promise<Result<void>>, success: string) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await action()
      if (!result.ok) throw new Error(result.error.message)
      await tracking.refetch({ throwOnError: true })
      setMessage(success)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Takip durumu kaydedilemedi.') }
    finally { setBusy(false) }
  }
  const items = useMemo(() => tracking.data && snapshot.data
    ? buildActivityReviewItems(snapshot.data, tracking.data, foreign.data?.rows ?? [], trackingToday(new Date(tracking.data.read_at)))
    : [], [tracking.data, snapshot.data, foreign.data])
  if (tracking.isPending || snapshot.isPending) return <p role="status" className="text-sm text-ink-muted">İşlem takibi yükleniyor…</p>
  if (tracking.isError || snapshot.isError || !tracking.data || !snapshot.data) return <QueryError title="İşlem takibi doğrulanamadı" message="Güncel kayıtlar alınamadı; takibi yenile." onRetry={() => void Promise.all([tracking.refetch(), snapshot.refetch()])} />
  const context = tracking.data
  const data = snapshot.data
  const today = trackingToday(new Date(context.read_at))
  const visible = items.filter(item => !reviewIsHidden(item, context.reviews, new Date(context.read_at)))
  const fresh = recentActivity(context)
  const balances = balanceExplanations(context)
  const hints = movementHints(context)
  const month = monthlyReview(data.cardExpenses, today)
  const closed = reviewIsHidden(month, context.reviews, new Date(context.read_at))
  const changed = context.reviews.some(row => row.item_key === month.key && row.fingerprint !== month.fingerprint)
  const week = weeklyTrackingKey(today)
  const completedStep = (group: ReviewItem['group']) => reviewIsHidden({ key: `weekly:${week}:${group}`, fingerprint: weeklyFingerprint(items, group) }, context.reviews, new Date(context.read_at))
  const step = selectedStep ?? steps.find(entry => !completedStep(entry.id))?.id ?? 'movements'
  const complete = steps.every(entry => completedStep(entry.id))
  const incomplete = data.missingTables.length > 0 || foreign.isPending || foreign.isError || Boolean(foreign.data?.recoveryWarning)
  const rows = showReviewed ? items : visible
  const refundPanel = <RefundTrackingPanel key={params.get('story') ?? 'default'} data={data} context={context} onChange={() => tracking.refetch({ throwOnError: true })} />
  return <section id={compact ? undefined : 'islem-takibi'} data-navigation-busy={busy ? 'true' : undefined} aria-label={compact ? 'Son baktığından beri' : 'İşlem takibi'} className="min-w-0 scroll-mt-44 space-y-4 rounded-xl border border-line-strong bg-raised p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-bold">{compact ? 'Son baktığından beri' : 'İşlem takibi'}</h2>
      <Button size="sm" variant="outline" disabled={busy || tracking.isFetching} onClick={() => void Promise.all([tracking.refetch(), snapshot.refetch(), foreign.refetch()])}>Yenile</Button>
    </div>
    {incomplete ? <p role="alert" className="text-sm text-warning">Bazı kaynaklar henüz doğrulanmadı. İnceleme listesi eksik olabilir; haftalık kontrolü tamamlamadan kaynakları yenile.</p> : null}
    {context.checkpoint ? <>
      <p className="text-xs text-ink-muted">Son incelenen okuma: {new Date(context.checkpoint.seen_at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}</p>
      <p className="text-sm">{fresh.expenses.length} yeni kart hareketi · {fresh.accountEvents.length} hesap hareketi · {fresh.history.length} diğer işlem kaydı</p>
      <p className="text-xs text-ink-muted">Hareket ve geçmiş sayaçları aynı işleme ait olabilir; birbirine eklenmez.</p>
    </> : <p className="text-sm text-ink-muted">İlk kontrolünü kaydet. Sonraki girişlerinde bu okumadan sonra eklenen hareketler gösterilecek.</p>}
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" disabled={busy} onClick={() => void write(() => acknowledgeActivity(context), context.checkpoint ? 'Görülen okuma kaydedildi.' : 'Değişiklik takibi başladı.')}>{context.checkpoint ? 'Bu okumayı gördüm' : 'Değişiklik takibini başlat'}</Button>
      {compact ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary" to="/kartlar?tracking=1#islem-takibi">İşlem takibi · {visible.length} inceleme →</Link> : null}
    </div>
    {fresh.expenses.length || fresh.history.length ? <DeferredDetails summary="Yeni kayıtları göster" summaryClassName="cursor-pointer py-3 text-sm font-semibold">
      <ul className="divide-y divide-line text-sm">
        {fresh.expenses.map(row => <li key={`expense:${row.id}`} className="flex flex-wrap justify-between gap-2 py-2"><Link className="text-primary" to={`/kartlar?tracking=1&story=${encodeURIComponent(row.id)}#islem-takibi`}>{maskText(row.description)}</Link><span>{formatAmount(row.amount)}</span></li>)}
        {fresh.history.map(row => <li key={`history:${row.id}`} className="flex flex-wrap justify-between gap-2 py-2"><span>{maskText(row.title)}</span><span>{formatAmount(row.amount)}</span></li>)}
      </ul>
    </DeferredDetails> : null}
    {!compact ? <>
      {params.get('story') ? refundPanel : null}
      <DeferredDetails summary="Ekstre farkları ve satırlar" summaryClassName="cursor-pointer py-3 font-semibold"><StatementDetails data={data} /></DeferredDetails>
      <DeferredDetails summary="Otomasyon geçmişi" summaryClassName="cursor-pointer py-3 font-semibold"><AutomationHistory data={data} context={context} /></DeferredDetails>
      <DeferredDetails summary="Bakiye neden değişti?" summaryClassName="cursor-pointer py-3 font-semibold">
        <p className="text-xs text-ink-muted">Son incelenen okuma ile bu okuma karşılaştırılır. Geri tarihli kayıtlar eklenme zamanıyla hesaba katılır. Bu döküm banka bakiyesinin doğruluğunu kanıtlamaz.</p>
        {balances.length ? balances.map(row => <div key={row.cardId} className="space-y-1 border-b border-line py-3 text-sm">
          <h3 className="font-semibold">{maskText(data.cards.find(card => card.id === row.cardId)?.card_name ?? 'Hesap')}</h3>
          <p>Önce {formatAmount(row.before)} → şimdi {formatAmount(row.balance)} · Değişim {formatAmount(row.change)}</p>
          <p>Kayıtlı hareketlerin neti: {formatAmount(row.recorded)}</p>
          {!equalsTL(row.unexplained, 0) ? <p className="text-warning">Bu aralıktaki defterle açıklanamayan fark: {formatAmount(row.unexplained)}. <Link to="/veri-sagligi" className="underline">Hesabı karşılaştır</Link></p> : null}
          <ul>{row.events.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-2 py-1 text-xs"><span>{formatDate(event.occurred_at.slice(0, 10))} · {maskText(hints.get(event.id) ?? event.note ?? (event.amount_kurus > 0 ? 'Para girişi' : 'Para çıkışı'))}</span><span>{formatAmount(toTL(event.amount_kurus))}</span></li>)}</ul>
        </div>) : <p className="py-3 text-sm text-ink-muted">Karşılaştırma için ilk okumayı kaydet. Önceki kontrol 90 günden eskiyse yeni bir başlangıç gerekir.</p>}
      </DeferredDetails>
      <FeatureSection id="incelenenler" className="space-y-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">İncelenecek işlemler · {visible.length}</h3><label className="flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={showReviewed} onChange={event => setReviewFilter({ key, checked: event.target.checked })} />İncelenenleri de göster</label></div>
        <p className="text-xs text-ink-muted">İncelendi ve Çözüldü yalnız takip durumudur. Yeni kanıt geldiğinde konu yeniden açılır; finans kayıtları değişmez.</p>
        {!rows.length ? <p className="text-sm">Bu okumada inceleme bekleyen işlem yok.</p> : <ul className="divide-y divide-line">{rows.map(item => <li key={item.key} className="space-y-2 py-3">
          <div className="flex flex-wrap justify-between gap-2"><Link className="font-semibold text-primary" to={item.href}>{maskText(item.title)} →</Link>{item.amount !== undefined ? <span className="text-sm">{formatAmount(item.amount)}</span> : null}</div>
          <p className="text-xs text-ink-muted">{maskText(item.reason)}</p>
          {reviewIsHidden(item, context.reviews, new Date(context.read_at)) ? <p className="text-xs text-ink-muted">{context.reviews.find(review => review.item_key === item.key)?.status === 'snoozed' ? 'Ertelendi' : context.reviews.find(review => review.item_key === item.key)?.status === 'resolved' ? 'Çözüldü olarak işaretlendi' : 'İncelendi'}</p> : <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void write(() => setActivityReview(item.key, item.fingerprint, 'reviewed'), 'İnceleme kaydedildi.')}>İncelendi</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void write(() => setActivityReview(item.key, item.fingerprint, 'snoozed', new Date(Date.parse(context.read_at) + 86_400_000).toISOString()), 'Bir gün ertelendi.')}>1 gün ertele</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void write(() => setActivityReview(item.key, item.fingerprint, 'resolved'), 'Konu çözüldü olarak işaretlendi.')}>Çözüldü</Button>
          </div>}
          {reviewIsHidden(item, context.reviews, new Date(context.read_at)) ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => void write(() => setActivityReview(item.key, item.fingerprint, 'open'), 'Konu yeniden açıldı.')}>Yeniden aç</Button> : null}
        </li>)}</ul>}
      </FeatureSection>
      {!params.get('story') ? refundPanel : null}
      <DeferredDetails summary={`Aylık kart kontrolü · ${month.month} · ${closed ? 'Tamamlandı' : changed ? 'Kayıtlar değişti' : 'İncele'}`} summaryClassName="cursor-pointer py-3 font-semibold">
        <div className="space-y-2 text-sm">
          <p>{month.count} kesinleşmiş alışveriş · {formatAmount(month.total)}</p>
          <p>{month.installments} taksitli alışveriş · {month.pending} provizyon · {month.missing} kategorisiz kayıt</p>
          <p className="text-xs text-ink-muted">Taksitli alışverişin tamamı işlem ayında sayılır. Provizyon ve devir tutarları hariçtir. Bu kontrol kart borcunu değiştirmez. Kayıtlar değişirse yeniden açılır.</p>
          <Button size="sm" disabled={busy || incomplete || snapshot.isFetching || tracking.isFetching}
            onClick={() => void write(() => setActivityReview(month.key, month.fingerprint, closed ? 'open' : 'reviewed'),
              closed ? 'Aylık kontrol yeniden açıldı.' : 'Aylık kontrol kaydedildi.')}>
            {closed ? 'Aylık kontrolü yeniden aç' : 'Aylık kontrolü tamamla'}
          </Button>
        </div>
      </DeferredDetails>
      <div className="space-y-3 border-t border-line pt-4" aria-label="Haftalık kontrol">
        <h3 className="font-bold">Haftalık kontrol · {formatDate(week)}</h3>
        <p className="text-sm">{complete ? 'Bu haftanın üç kontrolü kaydedildi. Yeni bir inceleme konusu çıkarsa ilgili adım yeniden açılır.' : 'Kaldığın adımdan devam et. İlerleme hesabında saklanır.'}</p>
        <div className="flex flex-wrap gap-2">{steps.map((entry, index) => <Button key={entry.id} size="sm" variant={step === entry.id ? 'default' : 'outline'} aria-pressed={step === entry.id} onClick={() => setSelectedStep(entry.id)}>{index + 1}. {entry.label}{completedStep(entry.id) ? ' ✓' : ''}</Button>)}</div>
        <p className="text-sm">{visible.filter(item => item.group === step).length} inceleme konusu var.</p>
        <ul className="space-y-2 text-sm">{visible.filter(item => item.group === step).map(item => <li key={item.key}><Link to={item.href} className="inline-flex min-h-11 items-center text-primary">{maskText(item.title)} →</Link></li>)}</ul>
        {step === 'accounts' ? <Link className="inline-flex min-h-11 items-center text-sm text-primary" to="/veri-sagligi">Hesapları bankayla karşılaştır →</Link> : step === 'dues' ? <Link className="inline-flex min-h-11 items-center text-sm text-primary" to="/odemeler">Tüm vadeleri aç →</Link> : null}
        <div><Button size="sm" disabled={busy || incomplete || completedStep(step)} onClick={() => void write(async () => {
          const result = await setActivityReview(`weekly:${week}:${step}`, weeklyFingerprint(items, step), 'reviewed')
          if (result.ok) setSelectedStep(null)
          return result
        }, 'Haftalık kontrol adımı kaydedildi.')}>{completedStep(step) ? 'Bu adım kontrol edildi' : 'Bu adımı kontrol ettim'}</Button></div>
      </div>
    </> : null}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    {message ? <p role="status" className="text-sm text-success">{message}</p> : null}
  </section>
}
