import { Check, ChevronRight, Receipt, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { Card, CardExpense, Payment, TransactionHistory } from '../../types/database'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { buildDashboardBills } from '../../utils/dashboardBills'
import { categoryMonthLabel } from '../../utils/categorySpending'
import { dateInputValue, formatDate } from '../../utils/date'
import type { FinanceObligation } from '../../utils/obligations'

export function MonthlyBillsPanel({ payments, history, expenses, cards, today, unavailable, onPay }: {
  payments: Payment[]
  history: TransactionHistory[]
  expenses: CardExpense[]
  cards: Card[]
  today: Date
  unavailable: boolean
  onPay: (obligation: FinanceObligation) => void
}) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const [showAll, setShowAll] = useState(false)
  const model = useMemo(() => buildDashboardBills(payments, history, expenses, cards, today), [payments, history, expenses, cards, today])
  const todayKey = dateInputValue(today)
  const visible = showAll ? model.rows : model.rows.slice(0, 4)
  return <section aria-label="Bu ayın faturaları ve abonelikleri" className="min-w-0 rounded-3xl border border-line-strong bg-raised p-5 sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <div><p className="text-xs font-medium text-ink-muted">{categoryMonthLabel(todayKey.slice(0, 7))}</p><h2 className="mt-1 font-display text-lg font-bold tracking-tight">Faturalar ve abonelikler</h2></div>
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/8 text-primary"><Receipt size={20} aria-hidden="true" /></span>
    </div>
    {unavailable ? <p role="status" className="mt-5 text-sm text-warning">Güncel ödeme durumları doğrulanamadı. Ödemeler ekranından yeniden kontrol et.</p> : <>
      <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm"><span className="font-semibold">{model.pendingCount} bekleyen</span><span className="flex items-center gap-1.5 text-ink-muted"><Check size={15} className="text-success" aria-hidden="true" />{model.paidCount} ödendi / eşleşti</span></div>
      {model.pendingCount > 0 ? <div className="mt-3 rounded-2xl bg-page px-4 py-3"><p className="text-xs text-ink-muted">{model.hasEstimates ? 'Bekleyen kayıtlı tutar / tahmin' : 'Bekleyen plan tutarı'}</p><p className="serit-num mt-1 break-words text-xl font-semibold">{formatAmount(model.pendingTotal)}</p>{model.unknownCount > 0 ? <p className="mt-1 text-xs text-ink-muted">{model.unknownCount} kaydın tutarı henüz bilinmiyor.</p> : null}</div> : null}
      {model.rows.length === 0 ? <p className="mt-5 text-sm leading-relaxed text-ink-muted">Bu ay için fatura veya abonelik kaydı bulunmuyor. Düzenli ödemelerini ekleyerek burada takip edebilirsin.</p> : <ul className="mt-3 divide-y divide-line">
        {visible.map(row => {
          const settled = row.status === 'paid' || row.status === 'matched'
          const overdue = row.status === 'pending' && row.date < todayKey
          const label = row.status === 'matched' ? 'Banka işlemiyle eşleşti' : row.status === 'paid' ? 'Ödeme kaydedildi' : row.status === 'reversed' ? 'Eşleşme geri alınmış' : overdue ? 'Gecikti' : row.date === todayKey ? 'Bugün' : 'Bekliyor'
          return <li key={row.id} className="py-3">
            <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words text-sm font-semibold">{maskText(row.title)}</p>{row.amount !== null ? <span className="serit-num shrink-0 text-sm">{row.estimated && !row.amount ? 'Tutar bekleniyor' : `${row.estimated ? '≈ ' : ''}${formatAmount(row.amount)}`}</span> : null}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted"><span className={overdue || row.status === 'reversed' ? 'text-warning' : settled ? 'text-success' : ''}>{label}</span>{!settled ? <span>{formatDate(row.date)}</span> : null}{row.automatic && !settled ? <span className="inline-flex items-center gap-1"><RefreshCw size={12} aria-hidden="true" />Kart talimatı</span> : null}</div>
            {row.obligation?.action ? <button type="button" onClick={() => onPay(row.obligation!)} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary">Ödeme kaydet<span className="sr-only"> — {maskText(row.title)}</span><ChevronRight size={14} aria-hidden="true" /></button> : null}
          </li>
        })}
      </ul>}
      {model.rows.length > 4 ? <button type="button" aria-expanded={showAll} onClick={() => setShowAll(value => !value)} className="min-h-11 text-sm font-semibold text-primary">{showAll ? 'Listeyi daralt' : `${model.rows.length - 4} kayıt daha göster`}</button> : null}
    </>}
    <Link to="/odemeler?view=plans" className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-line pt-3 text-sm font-semibold text-primary">Tüm düzenli ödemeler<ChevronRight size={16} aria-hidden="true" /></Link>
  </section>
}
