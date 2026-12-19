import { CalendarDays, Check, MoreVertical, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { CrudPage } from '../components/CrudPage'
import { FinancePaymentDrawer } from '../components/finance/FinancePaymentDrawer'
import { SimpleModal } from '../components/SimpleModal'
import { useConfirmDialog } from '../components/ui/use-confirm-dialog'
import { QueryError } from '../components/ui/query-error'
import { useInvalidateFinanceSnapshot } from '../app/useFinanceSnapshot'
import {
  deleteLoanInstallment,
  fetchLoanInstallments,
  fetchLoanInstallmentsByLoan,
  updateLoanInstallment,
  upsertLoanInstallments,
} from '../data/repositories/loansRepo'
import type { Loan, LoanInstallment } from '../types/database'
import { formatDate } from '../utils/date'
import { parseNativeNumber } from '../utils/formatCurrency'
import { sumTL } from '../utils/money'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useSeritAmount } from '../components/serit'
import { useFinancePaymentDrawer } from '../hooks/useFinancePaymentDrawer'
import { BankLogo } from '../components/finance/BankLogo'
import { LoanOverview } from './LoansPage.components'
import {
  getBankaKartlari,
  getNextPaymentDate,
  loanFields,
  loanProgress,
  markPaidWithoutCashPayload,
  nextPendingInstallment,
  optionalDate,
  optionalDay,
  pastDuePendingInstallments,
  syncLoanInstallmentPlan,
  validateLoanForm,
} from './LoansPage.helpers'

// Kredi özeti (remaining_amount/installments/status) artık DB'de loan_installments
// üzerindeki sync_loan_summary trigger'ından türetiliyor (Faz 2). İstemci tarafı
// recompute fazlalıktı ve float topluyordu; kaldırıldı, trigger numeric ile kesin hesaplar.

// Tüm taksitleri ödenen krediyi trigger 'closed' yapar; kapalı krediler listede
// aktiflerin altında, varsayılan kapalı bir "Tamamlananlar" bölümünde toplanır.
const COMPLETED_LOAN_GROUPS = ['Tamamlananlar']

export function LoansPage() {
  const { formatAmount } = useBalancePrivacy()
  // Şerit blokları rakam/birim parçalarını, renderDetails/çekmece ise
  // formatAmount metnini kullanır; ikisi de kuruşu korur.
  const seritAmount = useSeritAmount()
  const { confirm, confirmDialog } = useConfirmDialog()
  const { drawerProps, openPaymentDrawer } = useFinancePaymentDrawer('loans')
  const [reloadLoans, setReloadLoans] = useState<(() => Promise<void>) | null>(null)
  const [installments, setInstallments] = useState<LoanInstallment[]>([])
  const [installmentsError, setInstallmentsError] = useState('')
  const [installmentsLoading, setInstallmentsLoading] = useState(true)
  const [planMenuOpenId, setPlanMenuOpenId] = useState<string | null>(null)
  const [editingPlanItem, setEditingPlanItem] = useState<LoanInstallment | null>(null)
  const [planDueDate, setPlanDueDate] = useState('')
  const [planAmount, setPlanAmount] = useState('')
  const [planNote, setPlanNote] = useState('')
  const [planError, setPlanError] = useState('')
  const [planSaving, setPlanSaving] = useState(false)

  const invalidateSnapshot = useInvalidateFinanceSnapshot()
  const loadInstallments = useCallback(async () => {
    setInstallmentsLoading(true)
    const result = await fetchLoanInstallments()
    if (result.ok) { setInstallments(result.data); setInstallmentsError('') }
    else setInstallmentsError(result.error.message ?? 'Taksitler yüklenemedi.')
    setInstallmentsLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInstallments()
  }, [loadInstallments])

  useEffect(() => {
    function handleClickOutside() {
      setPlanMenuOpenId(null)
    }

    if (planMenuOpenId) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [planMenuOpenId])

  async function openInstallmentPayment(loan: Loan, item: LoanInstallment, reload: () => Promise<void>) {
    setReloadLoans(() => reload)
    await openPaymentDrawer(
      {
        id: `loan-installment-${item.id}`,
        kind: 'loan_installment',
        action: 'pay_loan_installment',
        sourceId: item.id,
        title: loan.loan_name,
        subtitle: `${loan.bank_name} - ${item.installment_no}. taksit`,
        date: item.due_date,
        amount: item.amount,
        direction: 'outflow',
      },
      {
        loadCards: getBankaKartlari,
        reload,
        afterSuccess: async () => {
          await Promise.all([loadInstallments(), invalidateSnapshot()])
        },
        detail: (
          <>
            <p className="font-semibold text-ink">{loan.loan_name}</p>
            <p className="mt-0.5">
              {item.installment_no}. taksit · {formatDate(item.due_date)}
            </p>
            <p className="mt-0.5">Kalan taksit: {loan.remaining_installments}</p>
          </>
        ),
      },
    )
  }

  function openPlanEdit(item: LoanInstallment) {
    setEditingPlanItem(item)
    setPlanDueDate(item.due_date)
    setPlanAmount(String(item.amount))
    setPlanNote(item.note ?? '')
    setPlanError('')
    setPlanMenuOpenId(null)
  }

  async function handlePlanEditSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingPlanItem) return

    const amount = parseNativeNumber(planAmount)
    if (!planDueDate) {
      setPlanError('Vade tarihi zorunlu.')
      return
    }
    if (amount <= 0) {
      setPlanError('Taksit tutarı 0’dan büyük olmalı.')
      return
    }

    setPlanSaving(true)
    const result = await updateLoanInstallment(editingPlanItem.id, {
      due_date: planDueDate,
      amount,
      note: planNote || null,
      updated_at: new Date().toISOString(),
    })

    setPlanSaving(false)
    if (!result.ok) {
      setPlanError(result.error.message ?? 'Taksit güncellenemedi.')
      return
    }

    await Promise.all([loadInstallments(), reloadLoans?.(), invalidateSnapshot()])

    setEditingPlanItem(null)
  }

  // BM-5c: Uygulama öncesi bankada zaten ödenmiş taksitleri nakit hareketi
  // olmadan "ödendi" işaretler; sync_loan_summary özeti otomatik yeniden kurar.
  async function markInstallmentsPaidWithoutCash(
    rows: LoanInstallment[],
    reload: () => Promise<void>,
    setError: (message: string) => void,
  ) {
    const confirmed = await confirm({
      title: rows.length === 1 ? 'Taksiti ödendi say' : `${rows.length} taksiti ödendi say`,
      description:
        'Banka bakiyesinden para DÜŞÜLMEZ; taksit(ler) uygulama öncesinde bankada ödenmiş kabul edilir ve kredi özeti yeniden hesaplanır.',
      confirmLabel: 'Ödendi say',
    })
    if (!confirmed) return

    const result = await upsertLoanInstallments(markPaidWithoutCashPayload(rows))
    if (!result.ok) {
      setError(result.error.message ?? 'Taksitler ödendi sayılamadı.')
      return
    }

    await Promise.all([loadInstallments(), reload(), invalidateSnapshot()])
  }

  async function deletePlanItem(item: LoanInstallment, reload: () => Promise<void>, setError: (message: string) => void) {
    const confirmed = await confirm({
      title: 'Taksiti sil',
      description: 'Bu taksit ödeme planından silinecek ve kredi toplamları yeniden hesaplanacak.',
      confirmLabel: 'Sil',
      variant: 'destructive',
    })
    if (!confirmed) return

    const result = await deleteLoanInstallment(item.id)
    if (!result.ok) {
      setError(result.error.message ?? 'Taksit silinemedi.')
      return
    }

    await Promise.all([loadInstallments(), reload(), invalidateSnapshot()])
  }

  function renderPaymentPlan(loan: Loan, reload: () => Promise<void>, setError: (message: string) => void) {
    if (installmentsLoading) return <p role="status" className="py-3 text-sm text-ink-muted">Ödeme planı yükleniyor…</p>
    if (installmentsError) return <QueryError title="Ödeme planı yüklenemedi" message={installmentsError} onRetry={() => void loadInstallments()} />
    const loanInstallments = installments.filter((item) => item.loan_id === loan.id)
    if (loanInstallments.length === 0) {
      return (
        <section className="mt-4 rounded-2xl border border-dashed border-line-strong bg-page p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Ödeme planı yok</h3>
              <p className="mt-1 text-xs text-ink-muted">Kredi bilgilerinden aylık taksit listesini oluşturabilirsin.</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await syncLoanInstallmentPlan(loan)
                  await Promise.all([loadInstallments(), reload(), invalidateSnapshot()])
                } catch (syncError) {
                  setError(syncError instanceof Error ? syncError.message : 'Ödeme planı oluşturulamadı.')
                }
              }}
              className="shrink-0 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.97]"
            >
              Plan oluştur
            </button>
          </div>
        </section>
      )
    }

    const pastDuePending = pastDuePendingInstallments(loanInstallments)
    // Katlama: ödenmiş taksitler tek özet satırına, uzak bekleyenler de ayrı bir
    // katlamaya iner; varsayılan görünüm en yakın 3 taksittir. Satır menüleri
    // (Düzenle/Sil/Ödendi say) katlanan satırlarda da aynen durur.
    const paidItems = loanInstallments.filter((item) => item.status === 'ödendi')
    const pendingItems = loanInstallments.filter((item) => item.status !== 'ödendi')
    const visiblePending = pendingItems.slice(0, 3)
    const foldedPending = pendingItems.slice(3)

    const renderInstallmentRow = (item: LoanInstallment) => (
            <div
              key={item.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-line-strong bg-raised px-2 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <div className="col-start-1 row-start-1 min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-1 font-semibold text-ink">
                  <span>{item.installment_no}. taksit ·</span>
                  <span className="serit-num max-w-full break-words">{formatAmount(item.amount)}</span>
                </p>
                <p className="text-xs text-ink-muted">
                  {formatDate(item.due_date)} · {item.status === 'ödendi' ? 'Ödendi' : 'Bekliyor'}
                </p>
              </div>
              {item.status === 'ödendi' ? (
                <div
                  className="col-start-1 row-start-2 grid size-8 place-items-center rounded-full bg-success text-success-foreground sm:col-start-2 sm:row-start-1"
                  role="img"
                  aria-label="Taksit ödendi"
                >
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={nextPendingInstallment(loan, installments)?.id !== item.id}
                  title={nextPendingInstallment(loan, installments)?.id !== item.id ? "Önce sıradaki taksitin ödemesini kaydet" : undefined}
                  onClick={() => void openInstallmentPayment(loan, item, reload)}
                  aria-label={`${item.installment_no}. taksit için ödeme kaydet`}
                  className="col-start-1 row-start-2 inline-flex min-h-11 items-center justify-center gap-1.5 justify-self-start rounded-lg border border-line-strong bg-raised px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] active:scale-[0.97] disabled:opacity-45 sm:col-start-2 sm:row-start-1"
                >
                  <ReceiptText size={13} aria-hidden="true" />
                  Ödeme kaydet
                </button>
              )}
              <div className="relative col-start-2 row-start-1 sm:col-start-3">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    setPlanMenuOpenId(planMenuOpenId === item.id ? null : item.id)
                  }}
                  className="grid size-11 place-items-center rounded-full text-ink-muted transition hover:bg-black/[.03] dark:hover:bg-white/[.04] hover:text-ink"
                  aria-label={`${item.installment_no}. taksit menüsü`}
                >
                  <MoreVertical size={16} />
                </button>
                {planMenuOpenId === item.id ? (
                  <div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-lg border border-line-strong bg-raised py-1">
                    {item.status !== 'ödendi' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanMenuOpenId(null)
                          void markInstallmentsPaidWithoutCash([item], reload, setError)
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                      >
                        <Check size={14} />
                        Ödendi say
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openPlanEdit(item)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                    >
                      <Pencil size={14} />
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlanMenuOpenId(null)
                        void deletePlanItem(item, reload, setError)
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={14} />
                      Sil
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
    )

    return (
      <section className="mt-4 rounded-xl bg-secondary/55 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Ödeme planı</h3>
          <div className="flex items-center gap-2">
            {pastDuePending.length > 0 ? (
              <button
                type="button"
                onClick={() => void markInstallmentsPaidWithoutCash(pastDuePending, reload, setError)}
                className="min-h-11 rounded-lg border border-line-strong bg-raised px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-black/[.03] dark:hover:bg-white/[.04] active:scale-[0.97]"
                title="Uygulama öncesi bankada ödenmiş geçmiş taksitleri nakit hareketi olmadan işaretler"
              >
                Geçmişi ödendi say ({pastDuePending.length})
              </button>
            ) : null}
            <span className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-muted">
              {loanInstallments.filter((item) => item.status === 'ödendi').length}/{loanInstallments.length}
            </span>
          </div>
        </div>
        <div className="space-y-2">
          {paidItems.length > 0 ? (
            <details className="rounded-xl border border-line-strong bg-raised">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-semibold text-ink-muted [&::-webkit-details-marker]:hidden">
                <span className="inline-flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-success text-success-foreground">
                    <Check size={12} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {paidItems.length} taksit ödendi
                </span>
                <span className="font-mono text-xs tabular-nums">{formatAmount(sumTL(paidItems.map((item) => item.amount)))}</span>
              </summary>
              <div className="space-y-2 p-2 pt-0">{paidItems.map(renderInstallmentRow)}</div>
            </details>
          ) : null}
          {visiblePending.map(renderInstallmentRow)}
          {foldedPending.length > 0 ? (
            <details className="rounded-xl border border-line-strong bg-raised">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-semibold text-ink-muted [&::-webkit-details-marker]:hidden">
                <span>Sonraki {foldedPending.length} taksit</span>
                <span className="font-mono text-xs tabular-nums">{formatAmount(sumTL(foldedPending.map((item) => item.amount)))}</span>
              </summary>
              <div className="space-y-2 p-2 pt-0">{foldedPending.map(renderInstallmentRow)}</div>
            </details>
          ) : null}
        </div>
      </section>
    )
  }

  return (
    <>
      <CrudPage
        table="loans"
        overviewSelector={{
          label: 'Kredi seç',
          all: 'Tüm krediler',
          option: row => ({ value: row.id, label: `${row.loan_name} · ${row.bank_name}${row.status === 'active' ? '' : ' (Kapandı)'}` }),
        }}
        pageTitle="Krediler"
        pageLabel="Borç yönetimi"
        pageDescription="Aktif kredi yükünü, kalan taksitleri ve kapanan planları aynı yaşam döngüsünde yönet."
        addLabel="Kredi ekle"
        fields={loanFields}
        emptyTitle="Henüz kredi yok"
        emptyDescription="Aktif veya kapanmış kredilerini, taksit günleriyle birlikte ekleyebilirsin."
        validateForm={validateLoanForm}
        groupBy={(row) => (row.status === 'active' ? '' : 'Tamamlananlar')}
        collapsibleGroups={COMPLETED_LOAN_GROUPS}
        // Kredi kartı içinde ödeme planı taşıyor; 1440'ta üç sütun tek krediyi
        // sol üçte bire sıkıştırıp sağı boş bırakıyordu (UX turu B14).
        listGridClassName="xl:grid-cols-2"
        renderBeforeList={({ loading, rows }) => (!loading ? <LoanOverview loans={rows as Loan[]} installments={installments} /> : null)}
        afterSave={async (row) => {
          // BM-7 A-2: Plan bir kez oluştuktan sonra kullanıcıya aittir (satır
          // düzenleme/silme + "Ödendi say"). Her kredi kaydında jenerik şablondan
          // yeniden kurmak bu düzenlemeleri eziyordu; artık plan yalnız HİÇ yoksa
          // kurulur. Mevcut planı toplu yenilemek gerekirse "Plan oluştur" (boş
          // planda görünür) veya satır bazlı düzenleme kullanılır.
          const loan = row as Loan
          const currentPlan = await fetchLoanInstallmentsByLoan(loan.id)
          if (!currentPlan.ok) throw new Error(`Kredi kaydedildi; mevcut ödeme planı doğrulanamadı. ${currentPlan.error.message}`)
          const hasPlan = currentPlan.data.length > 0
          if (!hasPlan) {
            await syncLoanInstallmentPlan(loan)
          }
          await Promise.all([loadInstallments(), invalidateSnapshot()])
        }}
        afterDelete={async () => {
          await Promise.all([loadInstallments(), invalidateSnapshot()])
        }}
        getInitialValues={(row?: Loan) => ({
          bank_name: row?.bank_name ?? '',
          loan_name: row?.loan_name ?? '',
          total_amount: row?.total_amount ?? 0,
          monthly_payment: row?.monthly_payment ?? 0,
          installment_day: row?.installment_day ?? '',
          start_date: row?.start_date ?? '',
          end_date: row?.end_date ?? '',
          status: row?.status ?? 'active',
          note: row?.note ?? '',
        })}
        mapForm={(formData, userId, existingRow) => ({
          user_id: userId,
          bank_name: String(formData.get('bank_name') ?? '').trim(),
          loan_name: String(formData.get('loan_name') ?? '').trim(),
          total_amount: parseNativeNumber(formData.get('total_amount')),
          remaining_amount: existingRow ? (existingRow as Loan).remaining_amount : parseNativeNumber(formData.get('total_amount')),
          monthly_payment: parseNativeNumber(formData.get('monthly_payment')),
          installment_day: optionalDay(formData.get('installment_day')),
          start_date: optionalDate(formData.get('start_date')),
          end_date: optionalDate(formData.get('end_date')),
          remaining_installments: existingRow ? (existingRow as Loan).remaining_installments : 0,
          status: formData.get('status') as Loan['status'],
          note: String(formData.get('note') ?? '') || null,
        })}
        renderTitle={(row) => row.loan_name}
        renderSubtitle={(row) => `${row.bank_name} · ${row.status === 'active' ? 'Aktif kredi' : 'Kapalı kredi'}`}
        renderDetails={(row) => {
          const details = [
            `Kalan borç: ${formatAmount(row.remaining_amount)}`,
            `Aylık ödeme: ${formatAmount(row.monthly_payment)}`,
          ]
          return details
        }}
        renderCard={(row, { menu, reload, setError }) => {
          const loan = row as Loan
          const progress = loanProgress(loan, installments)
          const nextInstallment = nextPendingInstallment(loan, installments)
          const nextPaymentDate = nextInstallment
            ? formatDate(nextInstallment.due_date)
            : loan.installment_day
              ? getNextPaymentDate(loan.installment_day, loan.remaining_installments)
              : null

          return (
            <article className="rounded-2xl border border-line bg-raised p-3 min-[390px]:p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <BankLogo bankName={loan.bank_name} size="sm" />
                  <div className="min-w-0">
                    <h2 className="break-words text-base font-semibold leading-snug text-ink">{loan.loan_name}</h2>
                    <p className="break-words text-xs text-ink-muted">{loan.bank_name}</p>
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-[14.5px] font-semibold text-ink">
                      <span className="serit-num">
                        {progress.totalCount
                          ? `${progress.paidCount} / ${progress.totalCount} taksit ödendi`
                          : `${loan.remaining_installments} taksit kaldı`}
                      </span>
                      <span className="serit-num text-[13px] font-normal text-ink-muted">
                        {seritAmount(loan.monthly_payment).amount} ₺/ay
                      </span>
                    </p>
                  </div>
                </div>
                <div className="shrink-0">{menu}</div>
              </div>

              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
                <div
                  className="h-full rounded-full transition-[width] duration-200 ease-out"
                  style={{
                    width: `${Math.min(100, Math.max(0, progress.progressRate))}%`,
                    background: 'var(--primary)',
                  }}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-ink-muted">
                <span>
                  Kalan{' '}
                  {/* Kapanmış kredide kalan 0 → olumlu; kırmızı yerine jade. */}
                  <span
                    className="serit-num font-semibold"
                    style={{ color: loan.remaining_amount > 0 ? 'var(--ink)' : 'var(--primary)' }}
                  >
                    {seritAmount(loan.remaining_amount).amount} ₺
                  </span>
                </span>
                {nextPaymentDate ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={13} aria-hidden="true" />
                    Sıradaki <span className="serit-num font-semibold text-ink">{nextPaymentDate}</span>
                  </span>
                ) : null}
              </div>

              {renderPaymentPlan(loan, reload, setError)}
            </article>
          )
        }}
      />

      <FinancePaymentDrawer {...drawerProps} />

      <SimpleModal busy={planSaving} title="Taksiti düzenle" open={Boolean(editingPlanItem)} onClose={() => setEditingPlanItem(null)}>
        <form onSubmit={handlePlanEditSubmit} className="space-y-4">
          <label className="block text-sm font-semibold text-ink">
            Vade tarihi
            <input
              required
              type="date"
              value={planDueDate}
              onChange={(event) => setPlanDueDate(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-raised px-3 text-sm text-ink outline-none transition-all focus:border-ring focus:ring-2 focus:ring-ring/20 dark:bg-raised [color-scheme:light] dark:[color-scheme:dark]"
            />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Tutar
            <input
              required
              min="0"
              step="0.01"
              type="number"
              value={planAmount}
              onChange={(event) => setPlanAmount(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line-strong bg-raised px-3 text-sm font-mono tabular-nums text-ink outline-none transition-all focus:border-ring focus:ring-2 focus:ring-ring/20 dark:bg-raised"
            />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Not
            <textarea
              rows={3}
              value={planNote}
              onChange={(event) => setPlanNote(event.target.value)}
              className="mt-1 w-full resize-y rounded-xl border border-line-strong bg-raised px-3 py-2.5 text-sm text-ink outline-none transition-all focus:border-ring focus:ring-2 focus:ring-ring/20 dark:bg-raised"
            />
          </label>
          {planError ? (
            <p className="rounded-xl border border-destructive/20 bg-destructive/8 p-3 text-sm font-medium text-destructive">{planError}</p>
          ) : null}
          <button
            type="submit"
            disabled={planSaving}
            className="h-12 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50"
          >
            {planSaving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </form>
      </SimpleModal>
      {confirmDialog}
    </>
  )
}
