import type { Loan, LoanInstallment } from '../types/database'
import { formatDate } from '../utils/date'
import { sumTL } from '../utils/money'
import { HeroNumber, SERIT_TEXT, useSeritAmount } from '../components/serit'
import { nextPendingInstallment } from './LoansPage.helpers'

/**
 * Açık kredi taksitlerinin toplamı, aylık tutar ve sıradaki vade.
 */
export function LoanOverview({ loans, installments }: { loans: Loan[]; installments: LoanInstallment[] }) {
  const format = useSeritAmount()
  const activeLoans = loans.filter((loan) => loan.status === 'active')

  if (activeLoans.length === 0) {
    // Hiç kredi yoksa CrudPage'in kendi boş durumu devreye girer. Burada yalnızca
    // "kredileri olan ama hepsi kapanmış" durumu için olumlu tek satır.
    if (loans.length === 0) return null
    return (
      <p className="text-[13px] text-ink-muted">
        {loans.length === 1 ? 'Bu kredi kapandı' : 'Tüm kredilerin kapandı'} · kalan aylık ödeme{' '}
        <span className="serit-num font-semibold" style={{ color: SERIT_TEXT.brand }}>
          0 ₺
        </span>
        . Geçmiş planlar aşağıda.
      </p>
    )
  }

  const totalRemaining = sumTL(activeLoans.map((loan) => loan.remaining_amount))
  const totalMonthly = sumTL(activeLoans.map((loan) => loan.monthly_payment))
  const monthly = format(totalMonthly)
  const nextPayment = activeLoans
    .map((loan) => ({ loan, item: nextPendingInstallment(loan, installments) }))
    .filter((entry): entry is { loan: Loan; item: LoanInstallment } => Boolean(entry.item))
    .sort((a, b) => a.item.due_date.localeCompare(b.item.due_date))[0]

  return (
    <section className="rounded-2xl border border-line bg-raised p-4 sm:p-5">
      <HeroNumber
        label="Kalan kredi borcu"
        value={totalRemaining}
        description={
          <>
            {activeLoans.length} aktif kredi · aylık{' '}
            <span className="serit-num font-semibold" style={{ color: SERIT_TEXT.brand }}>
              {monthly.amount} {monthly.unit}
            </span>
          </>
        }
      />

      {nextPayment ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/65 px-3 py-2.5 text-sm">
          <div>
            <p className="text-xs text-ink-muted">Sıradaki taksit · {formatDate(nextPayment.item.due_date)}</p>
            <p className="break-words font-semibold text-ink">{nextPayment.loan.loan_name}</p>
          </div>
          <span className="serit-num break-words font-semibold text-ink">{format(nextPayment.item.amount).amount} ₺</span>
        </div>
      ) : null}
    </section>
  )
}
