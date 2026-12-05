import { CircleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useForeignCardSms } from '../../app/useForeignCardSms'
import { useAuth } from '../../auth/useAuth'
import { useActivityTracking } from '../../app/useActivityTracking'
import { useFinanceSnapshot } from '../../app/useFinanceSnapshot'
import { setActivityReview } from '../../data/repositories/activityTrackingRepo'
import { buildActivityReviewItems, reviewIsHidden, trackingToday } from '../../utils/activityTracking'
import type { AccountReconciliation, Card } from '../../types/database'
import { buildReconciliationItems, latestReconciliationByCard } from '../../utils/reconciliation'
import { Button } from '../ui/button'

type Props = {
  cards: Card[]
  reconciliations: AccountReconciliation[]
  healthIssueIds: string[]
  subscriptionIds: string[]
  onLastTopicReviewed: () => void
}

export function ForeignCardSmsNotice(props: Props) {
  const { user } = useAuth()
  return user ? <ReviewNotice key={user.id} {...props} /> : null
}

function ReviewNotice({ cards, reconciliations, healthIssueIds, subscriptionIds, onLastTopicReviewed }: Props) {
  const tracking = useActivityTracking()
  const snapshot = useFinanceSnapshot()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const query = useForeignCardSms()
  const reviewItems = tracking.data && snapshot.data ? buildActivityReviewItems(snapshot.data, tracking.data, query.data?.rows ?? [], trackingToday(new Date(tracking.data.read_at))) : []
  const differenceIds = buildReconciliationItems(cards, latestReconciliationByCard(reconciliations))
    .flatMap(item => item.status === 'drift' && item.last ? [item.last.id] : [])
  const smsWarning = query.isError ? 'Dövizli SMS durumu doğrulanamadı.'
    : query.data?.recoveryWarning ? 'Eski dövizli SMS kayıtlarının tamamı doğrulanamadı.' : null
  const topics = [
    {
      id: 'sms',
      recordIds: query.data?.rows.map(row => row.id) ?? [],
      label: 'Dövizli işlemler',
      describe: () => `${query.data?.rows.length ?? 0} dövizli işlemin kesin TL tutarı bekleniyor. Finansal toplamlar bu işlemleri içermiyor.`,
      href: '/kartlar?section=kartlar#doviz-sms',
      link: 'Dövizli işlemleri incele',
      warning: smsWarning,
    },
    {
      id: 'reconciliation',
      recordIds: differenceIds,
      label: 'Hesap farkları',
      describe: (count: number) => `${count} hesap veya kart karşılaştırmasında açık fark var.`,
      href: '/veri-sagligi',
      link: 'Hesap farklarını incele',
    },
    {
      id: 'health',
      recordIds: healthIssueIds,
      label: 'Veri bulguları',
      describe: (count: number) => `Hızlı veri kontrolünde ${count} bulgu var.`,
      href: '/veri-sagligi',
      link: 'Bulguları incele',
    },
    {
      id: 'subscriptions',
      recordIds: subscriptionIds,
      label: 'Abonelik adayları',
      describe: (count: number) => `${count} abonelik adayı inceleme bekliyor.`,
      href: '/odemeler?view=plans#abonelikler',
      link: 'Abonelik adaylarını incele',
    },
  ].map(topic => {
    const linkedItems = reviewItems.filter(item => topic.id === 'sms' ? item.key.startsWith('foreign:')
      : topic.id === 'health' ? item.key.startsWith('reconciliation:health:')
      : topic.id === 'subscriptions' ? item.key.startsWith('subscription:')
      : reconciliations.some(row => differenceIds.includes(row.id) && item.key === `reconciliation:${row.card_id}`))
    const count = tracking.data ? linkedItems.filter(item => !reviewIsHidden(item, tracking.data!.reviews, new Date(tracking.data!.read_at))).length : topic.recordIds.length
    return { ...topic, linkedItems, count }
  }).filter(topic => topic.count > 0 || topic.warning)

  async function markReviewed(topic: typeof topics[number]) {
    if (busy || !tracking.data) return
    setBusy(true); setError('')
    try {
      const results = await Promise.all(topic.linkedItems.map(item => setActivityReview(item.key, item.fingerprint, 'reviewed')))
      const failed = results.find(result => !result.ok)
      if (failed && !failed.ok) throw new Error(failed.error.message)
      await tracking.refetch({ throwOnError: true })
      if (topics.length === 1) onLastTopicReviewed()
      else headingRef.current?.focus({ preventScroll: true })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'İnceleme durumu kaydedilemedi.') }
    finally { setBusy(false) }
  }

  if (topics.length === 0) return null
  return (
    <section aria-label="İncelenecekler" className="rounded-2xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm">
      <h2 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 font-bold text-ink">
        <CircleAlert size={17} className="shrink-0 text-warning" aria-hidden="true" />
        İncelenecekler · {topics.length} başlık
      </h2>
      <ul className="mt-2 grid gap-x-4 divide-y divide-line @min-[50rem]/ozet:grid-cols-2 @min-[50rem]/ozet:divide-y-0">
        {topics.map(topic => (
          <li key={topic.id} className="flex flex-wrap items-start justify-between gap-x-3 py-2 @min-[50rem]/ozet:border-t @min-[50rem]/ozet:border-line">
            <div>
              {topic.count > 0 && !(topic.id === 'sms' && query.isError) ? <p>{topic.describe(topic.count)}</p> : null}
              {topic.warning ? <p>{topic.warning}</p> : null}
              <Link className="inline-flex min-h-11 items-center font-semibold text-primary" to={topic.href}>{topic.link} →</Link>
            </div>
            {topic.warning ? null : (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                aria-label={`İncelendi olarak işaretle (${topic.label})`}
                disabled={busy || !tracking.data || tracking.isError || snapshot.isError}
                onClick={() => void markReviewed(topic)}
              >
                İncelendi
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
    </section>
  )
}
