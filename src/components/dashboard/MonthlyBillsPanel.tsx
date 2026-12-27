import { formatPlannedAmount } from '../../utils/formatCurrency'
import { ArrowUpRight, Check, ChevronRight, Receipt, RefreshCw } from 'lucide-react'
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

  return (
    <section aria-label="Bu ayın faturaları ve abonelikleri" className="min-w-0 rounded-2xl border border-line-strong bg-raised p-4 sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Receipt size={17} aria-hidden="true" /></span>
        <div>
          <h2 className="font-display text-base font-extrabold tracking-tight sm:text-lg">Faturalar ve abonelikler</h2>
          <p className="mt-0.5 text-xs font-medium text-ink-muted">{categoryMonthLabel(todayKey.slice(0, 7))}</p>
        </div>
      </div>

      {unavailable ? (
        <p role="status" className="mt-5 text-sm text-warning">Güncel ödeme durumları doğrulanamadı. Ödemeler ekranından yeniden kontrol et.</p>
      ) : (
        <>
          {model.rows.length ? (
            <div className="mt-4 rounded-xl border border-line bg-page px-3.5 py-3.5">
              {model.pendingCount > 0 ? (
                <div>
                  <p className="text-xs text-ink-muted">{model.hasEstimates ? 'Bekleyen kayıtlı tutar / tahmin' : 'Bekleyen plan tutarı'}</p>
                  <p className="mt-1 font-display text-[26px] font-extrabold tracking-tight [overflow-wrap:anywhere] tabular-nums">{formatAmount(model.pendingTotal)}</p>
                  {model.unknownCount > 0 ? <p className="mt-1 text-xs text-ink-muted">{model.unknownCount} kaydın tutarı henüz bilinmiyor.</p> : null}
                </div>
              ) : null}
              <div className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs ${model.pendingCount > 0 ? 'mt-2.5 border-t border-line pt-2.5' : ''}`}>
                <span className="font-bold">{model.pendingCount} bekleyen</span>
                <span className="flex items-center gap-1.5 text-ink-muted"><Check size={14} className="text-success" aria-hidden="true" />{model.paidCount} ödendi / eşleşti</span>
              </div>
            </div>
          ) : null}
          {model.rows.length === 0 ? (
            <p className="mt-5 text-sm leading-relaxed text-ink-muted">Bu ay için fatura veya abonelik kaydı bulunmuyor. Düzenli ödemelerini ekleyerek burada takip edebilirsin.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {visible.map(row => {
                const { obligation } = row
                const settled = row.status === 'paid' || row.status === 'matched'
                const overdue = row.status === 'pending' && row.date < todayKey
                const label = row.status === 'matched' ? 'Banka işlemiyle eşleşti' : row.status === 'paid' ? 'Ödeme kaydedildi' : row.status === 'reversed' ? 'Eşleşme geri alınmış' : overdue ? 'Gecikti' : row.date === todayKey ? 'Bugün' : 'Bekliyor'
                return (
                  <li key={row.id} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 flex-1 break-words text-sm font-semibold">{maskText(row.title)}</p>
                      {row.amount !== null ? <span className="serit-num max-w-full [overflow-wrap:anywhere] text-sm font-medium">{formatPlannedAmount(row.amount, row.estimated, formatAmount)}</span> : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <span className={overdue || row.status === 'reversed' ? 'font-bold text-warning' : settled ? 'font-medium text-success' : ''}>{label}</span>
                      {!settled ? <span>{formatDate(row.date)}</span> : null}
                      {row.automatic && !settled ? <span className="inline-flex items-center gap-1"><RefreshCw size={12} aria-hidden="true" />Kart talimatı</span> : null}
                    </div>
                    {obligation?.action ? (
                      <button type="button" onClick={() => onPay(obligation)} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-bold text-primary hover:underline">
                        Ödeme kaydet<span className="sr-only"> — {maskText(row.title)}</span><ChevronRight size={14} aria-hidden="true" />
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
          {model.rows.length > 4 ? (
            <button type="button" aria-expanded={showAll} onClick={() => setShowAll(value => !value)} className="min-h-11 text-sm font-semibold text-primary hover:underline">
              {showAll ? 'Listeyi daralt' : `${model.rows.length - 4} kayıt daha göster`}
            </button>
          ) : null}
        </>
      )}
      <Link to="/odemeler?view=plans" className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-line pt-2 text-sm font-bold text-primary">
        Tüm düzenli ödemeler<ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </section>
  )
}
