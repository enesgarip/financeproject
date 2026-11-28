import { useFinanceSnapshot } from '../../app/useFinanceSnapshot'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { FinanceObligation } from '../../utils/obligations'
import { formatDate } from '../../utils/date'

/** Ortak ödeme formunun başında güncel kalan ve en son kayıt birlikte görülür. */
export function PaymentContextSummary({ intent, skipAccount }: { intent: FinanceObligation; skipAccount: boolean }) {
  const snapshot = useFinanceSnapshot()
  const { formatAmount, maskText } = useBalancePrivacy()
  const last = snapshot.data?.transactionHistory.filter(row => row.source_id === intent.sourceId)
    .toSorted((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.created_at.localeCompare(a.created_at))[0]
  return <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs" aria-label="Ödeme öncesi durum">
    <p>Güncel işlem tutarı: {formatAmount(intent.amount)}</p>
    {snapshot.isPending ? <p>Son kayıt yükleniyor…</p> : snapshot.isError ? <p>Son kayıt doğrulanamadı.</p> : last ? <p>Son kayıt: {formatDate(last.occurred_at.slice(0, 10))} · {maskText(last.title)} · {formatAmount(last.amount)}</p> : <p>Bu kayıt için işlem geçmişi bulunamadı.</p>}
    <p>{skipAccount ? 'Seçili işlem hesap bakiyesini değiştirmez.' : intent.action === 'collect_debt' ? 'Seçilen hesabın bakiyesi tahsilat tutarı kadar artar.' : 'Seçilen ödeme kaynağı tutar kadar etkilenir; bakiye önizlemesini kontrol et.'}</p>
  </div>
}
