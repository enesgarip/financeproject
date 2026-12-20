import { AlertCircle, Check, CheckCircle2, ChevronDown, FileUp, Loader2, Monitor, Scale, X, XCircle } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  addCardExpense,
  applyCardProvision,
  cancelCardExpense,
  fetchCards,
  fetchCardExpenseMatchRows,
  fetchCardInstallmentMatchRows,
  fetchCardPaymentMatchRows,
  reconcileCardPaymentExpenses,
  payPaymentFromCardImport,
  recordCardInstallmentCarryover,
  type ExpenseMatchRow,
  type PaymentMatchRow,
} from '../../data/repositories/cardsRepo'
import { useAuth } from '../../auth/useAuth'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { extractPdfText } from '../../lib/pdfText'
import type { Card } from '../../types/database'
import {
  findExistingInstallmentPlan,
  matchDenizBankMovements,
  matchDenizBankInstallmentMovements,
  matchDenizBankMovementPayments,
  parseDenizBankMovementPdf,
  type ExistingInstallmentPlanHint,
  type DenizBankMovementMatch,
  type DenizBankMovementPaymentMatch,
  type ParsedDenizBankMovement,
  type ParsedDenizBankPayment,
} from '../../utils/denizBankMovementParser'
import { dateRangeFromIsoDates, rowsInReviewPeriod } from '../../utils/importReviewPeriod'
import { parseNumber } from '../../utils/formatCurrency'
import { insertAccountReconciliation } from '../../data/repositories/financePanelsRepo'
import { computeDrift } from '../../utils/reconciliation'
import { roundTL, sumTL, toKurus } from '../../utils/money'
import { getCardStatementPeriod } from '../../utils/cardStatement'
import { buildImportedInstallmentPlan } from '../../utils/importedInstallmentPlan'
import { postCardDebtCorrection } from '../../services/cardLedgerActions'
import { useBodyScrollLock } from '../ui/use-body-scroll-lock'
import { useDialogA11y } from '../ui/use-dialog-a11y'
import { useCategoryMemory } from '../../hooks/useCategoryMemory'
import { importedRowEventIds, sha256Hex } from '../../utils/sourceEventId'

type Step = 'upload' | 'review' | 'done'

type ImportableMovement = {
  selectionKey: string
  sourceEventId: string
  movement: ParsedDenizBankMovement
  plannedPayment: PaymentMatchRow | null
}

type CancellableExpense = {
  selectionKey: string
  expense: ExpenseMatchRow
}

type Props = {
  card: Card
  onClose: () => void
  onSuccess: () => void
}

function formatShortDate(iso: string) {
  if (!iso) return '-'
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T00:00:00`))
}

function statusLabel(movement: ParsedDenizBankMovement) {
  return movement.appStatus === 'provision' ? 'Provizyon' : 'Dönem içi'
}

function statusClassName(movement: ParsedDenizBankMovement) {
  return movement.appStatus === 'provision'
    ? 'bg-warning/10 text-warning'
    : 'bg-success/10 text-success'
}

function appExpenseStatusLabel(status: string) {
  if (status === 'provision') return 'Provizyon'
  if (status === 'posted') return 'Dönem içi'
  if (status === 'cancelled') return 'İptal'
  return status
}

function isMobileDevice() {
  return window.innerWidth < 768
}


export function CurrentMovementImportModal({ card, onClose, onSuccess }: Props) {
  const { formatAmount } = useBalancePrivacy()
  useBodyScrollLock(true)
  const { user } = useAuth()

  const [step, setStep] = useState<Step>('upload')
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [applying, setApplying] = useState(false)
  const [applyError, setApplyError] = useState('')

  const [matched, setMatched] = useState<ParsedDenizBankMovement[]>([])
  const [matches, setMatches] = useState<DenizBankMovementMatch[]>([])
  const [showMatched, setShowMatched] = useState(false)
  const [plannedPaymentMatches, setPlannedPaymentMatches] = useState<DenizBankMovementPaymentMatch[]>([])

  const [bankOnly, setBankOnly] = useState<ImportableMovement[]>([])
  const [appOnly, setAppOnly] = useState<CancellableExpense[]>([])
  // Banka "Dönem İçi" (posted) diyorsa ama app kaydı hâlâ provizyonsa: eşleşen
  // provizyon kesinleşmiş olarak işaretlenir (yeni satır AÇILMAZ) — tek otoriter kayıt.
  const [provisionPromotions, setProvisionPromotions] = useState<{ id: string; description: string }[]>([])
  const [manualReview, setManualReview] = useState<ParsedDenizBankMovement[]>([])
  const [payments, setPayments] = useState<ParsedDenizBankPayment[]>([])
  // Sadece sayı değil satırın kendisi tutulur: okunamayan satır sessiz veri
  // kaybıdır, kullanıcı ham metni görmeden eksiği fark edemez.
  const [ignoredRows, setIgnoredRows] = useState<string[]>([])
  const [ignoredOpen, setIgnoredOpen] = useState(false)
  const [periodLabel, setPeriodLabel] = useState('')

  // Manuel incelemeye düşen satır için "bu satıcının zaten planı var" ipucu.
  // Toplam taksit adedi PDF'te olmadığı için kullanıcı elle girer; aynı alışverişe
  // farklı aylarda farklı adet girilince ÇİFT PLAN doğuyordu (2026-08-16 vakası).
  const [planHints, setPlanHints] = useState<Map<number, ExistingInstallmentPlanHint>>(new Map())
  const [allMovements, setAllMovements] = useState<ParsedDenizBankMovement[]>([])
  const [sourceEventIds, setSourceEventIds] = useState<string[]>([])
  const [installmentCounts, setInstallmentCounts] = useState<Map<number, number>>(new Map())

  const [selectedImport, setSelectedImport] = useState<Set<string>>(new Set())
  const [selectedInstallments, setSelectedInstallments] = useState<Set<number>>(new Set())
  const [selectedCancel, setSelectedCancel] = useState<Set<string>>(new Set())
  const [resultMessage, setResultMessage] = useState('')
  const [matchDriftTL, setMatchDriftTL] = useState(0)
  const [driftCorrected, setDriftCorrected] = useState(false)

  // Import sonrası akış-içi mutabakat: kullanıcıyı ayrı ekrana göndermek yerine
  // "banka ne diyor?" sorusunu burada sorarız — import bittiği an app borcunun
  // doğru olduğu tek doğrulama noktası budur.
  const [appDebtAfterImport, setAppDebtAfterImport] = useState<number | null>(null)
  const [realDebtInput, setRealDebtInput] = useState('')
  const [reconcileSaving, setReconcileSaving] = useState(false)
  const [reconcileError, setReconcileError] = useState('')
  const [reconcileDone, setReconcileDone] = useState<'matched' | 'corrected' | null>(null)

  const fileRef = useRef<HTMLInputElement>(null)
  // Geçmiş harcamalardan öğrenilen kategori hafızası import önerilerine de akar.
  const categoryMemory = useCategoryMemory()

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.toLocaleLowerCase('tr-TR').endsWith('.pdf')) {
      setParseError('Lütfen bir PDF dosyası seç.')
      return
    }

    setParsing(true)
    setParseError('')
    setApplyError('')

    try {
      const text = await extractPdfText(file)
      const parsed = parseDenizBankMovementPdf(text, categoryMemory)
      if (!parsed.movements.length && !parsed.payments.length) {
        setParseError('DenizBank hareket tablosu okunamadı.')
        return
      }

      setAllMovements(parsed.movements)
      const nextArtifactHash = await sha256Hex(text)
      const nextSourceEventIds = await importedRowEventIds(nextArtifactHash, parsed.movements.map((movement) => JSON.stringify({
        date: movement.date,
        amount: movement.amount,
        description: movement.description,
        status: movement.appStatus,
        installmentNo: movement.installmentNo,
        installmentCount: movement.installmentCount,
      })))
      setSourceEventIds(nextSourceEventIds)
      setPayments(parsed.payments)
      setIgnoredRows(parsed.ignoredRows)

      const [expensesResult, installmentsResult, paymentsResult] = await Promise.all([
        fetchCardExpenseMatchRows(card.id),
        fetchCardInstallmentMatchRows(card.id),
        fetchCardPaymentMatchRows(card.id),
      ])
      if (!expensesResult.ok) {
        setParseError(expensesResult.error.message ?? 'Kart harcamaları yüklenemedi.')
        return
      }
      if (!paymentsResult.ok) {
        setParseError(paymentsResult.error.message ?? 'Planlı ödemeler yüklenemedi.')
        return
      }
      if (!installmentsResult.ok) {
        setParseError(installmentsResult.error.message ?? 'Kart taksitleri yüklenemedi.')
        return
      }

      const fallbackPeriod = dateRangeFromIsoDates([
        ...parsed.movements.map((m) => m.date),
        ...parsed.payments.map((p) => p.date),
      ])
      const cardPeriod = getCardStatementPeriod(card, fallbackPeriod?.end ?? null)
      const reviewPeriod = cardPeriod
        ? { start: cardPeriod.periodStart, end: cardPeriod.periodEnd, label: cardPeriod.periodLabel }
        : fallbackPeriod

      const cardPeriodExpenses = rowsInReviewPeriod(expensesResult.data, reviewPeriod)
      const fallbackPeriodExpenses = rowsInReviewPeriod(expensesResult.data, fallbackPeriod)
      const useFallbackPeriod = cardPeriodExpenses.length === 0 && fallbackPeriodExpenses.length > 0
      const periodExpenses = (useFallbackPeriod ? fallbackPeriodExpenses : cardPeriodExpenses)
        .filter((expense) => expense.installment_count <= 1)

      const installmentResult = matchDenizBankInstallmentMovements(
        parsed.movements.filter((movement) => movement.isInstallment),
        installmentsResult.data,
      )
      const result = matchDenizBankMovements(
        parsed.movements.filter((movement) => !movement.isInstallment),
        expensesResult.data.filter((expense) => expense.installment_count <= 1),
        periodExpenses,
        new Map(parsed.movements.map((row,i) => [row,nextSourceEventIds[i]])),
      )
      const installmentMatches: DenizBankMovementMatch[] = installmentResult.matches.map(({ movement, installment }) => ({
        movement,
        expense: {
          id: installment.id,
          spent_at: installment.due_month,
          amount: installment.amount,
          status: installment.status,
          description: installment.description,
          category: 'Taksit',
          installment_count: installment.installment_count,
          note: `${installment.installment_no}/${installment.installment_count}. taksit`,
        },
      }))

      const unmatchedNonInstallments = result.unmatched.filter((m) => !m.isInstallment)
      const paymentMatchResult = matchDenizBankMovementPayments(parsed.movements.filter((m) => !m.isInstallment), paymentsResult.data, card.id)
      const plannedPaymentByMovement = new Map<string, PaymentMatchRow>(
        paymentMatchResult.matches.map(({ movement, payment }) => [movement.rawLine, payment as PaymentMatchRow]),
      )

      const nextBankOnly = unmatchedNonInstallments.map((movement, index) => ({
        selectionKey: `bank-${index}:${movement.rawLine}`,
        sourceEventId: nextSourceEventIds[parsed.movements.indexOf(movement)]!,
        movement,
        plannedPayment: plannedPaymentByMovement.get(movement.rawLine) ?? null,
      }))
      // Terfi adayları YALNIZ gerçek harcama eşleşmelerinden (taksit değil) türetilir:
      // banka posted + app provizyon + kimliği olan. Body'de post_card_provision ile
      // kesinleştirilir; total borç değişmez (provizyon zaten borcu artırmıştı).
      const nextPromotions = result.matches
        .filter(({ movement, expense }) =>
          movement.appStatus === 'posted' && expense.status === 'provision' && typeof expense.id === 'string')
        .map(({ movement, expense }) => ({
          id: expense.id as string,
          description: expense.description ?? movement.description,
        }))
      const nextManual = installmentResult.unmatched
      // İpucu + adet ön-doldurma: mevcut plan bulunursa kullanıcı sayıyı sıfırdan
      // tahmin etmez. Eşleşme kuralından farklı ve daha gevşektir (tutar+açıklama),
      // o yüzden karar yine kullanıcıda — sadece doğru varsayılanı öneriyoruz.
      const nextHints = new Map<number, ExistingInstallmentPlanHint>()
      const nextCounts = new Map<number, number>()
      for (const movement of nextManual) {
        const hint = findExistingInstallmentPlan(movement, installmentsResult.data)
        if (!hint) continue
        const movementIndex = parsed.movements.indexOf(movement)
        nextHints.set(movementIndex, hint)
        if (hint.installmentCount >= movement.installmentNo) {
          nextCounts.set(movementIndex, hint.installmentCount)
        }
      }
      const nextAppOnly = result.appOnly
        .filter((expense): expense is ExpenseMatchRow => 'id' in expense && typeof expense.id === 'string')
        .map((expense, index) => ({
          selectionKey: `app-${index}:${expense.id}`,
          expense,
        }))

      setMatched([...result.matched, ...installmentResult.matches.map(({ movement }) => movement)])
      setMatches([...result.matches, ...installmentMatches])
      setShowMatched(false)
      setPlannedPaymentMatches(paymentMatchResult.matches)
      setPeriodLabel((useFallbackPeriod ? fallbackPeriod?.label : reviewPeriod?.label) ?? '')
      setBankOnly(nextBankOnly)
      setAppOnly(nextAppOnly)
      setProvisionPromotions(nextPromotions)
      setManualReview(nextManual)
      setPlanHints(nextHints)
      setInstallmentCounts(nextCounts)
      setMatchDriftTL(result.matchDriftTL)
      setDriftCorrected(false)
      setSelectedImport(new Set())
      setSelectedInstallments(new Set())
      setSelectedCancel(new Set())
      setStep('review')
    } catch (error) {
      setParseError(error instanceof Error ? error.message : 'PDF işlenirken bir hata oluştu.')
    } finally {
      setParsing(false)
    }
  }, [card, categoryMemory])

  function toggleImportAll() {
    if (selectedImport.size === bankOnly.length) setSelectedImport(new Set())
    else setSelectedImport(new Set(bankOnly.map((item) => item.selectionKey)))
  }

  function toggleImportRow(key: string) {
    setSelectedImport((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleCancelAll() {
    if (selectedCancel.size === appOnly.length) setSelectedCancel(new Set())
    else setSelectedCancel(new Set(appOnly.map((item) => item.selectionKey)))
  }

  function toggleCancelRow(key: string) {
    setSelectedCancel((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleInstallmentRow(key: number) {
    setSelectedInstallments((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function handleApply() {
    const toImport = bankOnly.filter((item) => selectedImport.has(item.selectionKey))
    const toCancel = appOnly.filter((item) => selectedCancel.has(item.selectionKey))
    const toImportInstallments = manualReview.filter((movement) => {
      const index = allMovements.indexOf(movement)
      const totalCount = installmentCounts.get(index) ?? 0
      return selectedInstallments.has(index) && totalCount >= movement.installmentNo
    })
    if (!toImport.length && !toCancel.length && !toImportInstallments.length && !provisionPromotions.length) return

    setApplying(true)
    setApplyError('')

    let importedCount = 0
    let cancelledCount = 0
    let promotedCount = 0
    const errors: string[] = []

    for (const item of toImport) {
      const { movement, plannedPayment, sourceEventId } = item
      const result = plannedPayment?.payment_method === 'manual'
        ? await payPaymentFromCardImport({
          paymentId: plannedPayment.id,
          sourceCardId: card.id,
          amount: movement.amount,
          spentAt: movement.date,
          sourceEventId,
          source: 'movement_import',
        })
        : await addCardExpense({
          cardId: card.id,
          amount: movement.amount,
          description: movement.description,
          spentAt: movement.date,
          category: movement.category,
          installmentCount: 1,
          status: movement.appStatus,
          source: 'movement_import',
          sourceEventId,
        })
      if (!result.ok) errors.push(`${movement.description}: ${result.error.message ?? 'Bilinmeyen hata.'}`)
      else importedCount++
    }

    for (const movement of toImportInstallments) {
      const index = allMovements.indexOf(movement)
      const sourceEventId = sourceEventIds[index]!
      const totalCount = installmentCounts.get(index) ?? 0
      const plan = buildImportedInstallmentPlan({
        originalDate: movement.date,
        installmentNo: movement.installmentNo,
        totalInstallments: totalCount,
        installmentAmount: movement.amount,
      })
      const result = plan.paidInstallments > 0
        ? await recordCardInstallmentCarryover({
          cardId: card.id,
          description: movement.description,
          installmentAmount: movement.amount,
          totalInstallments: plan.totalInstallments,
          paidInstallments: plan.paidInstallments,
          nextDueDate: plan.currentInstallmentDate,
          category: movement.category,
          sourceEventId,
        })
        : await addCardExpense({
          cardId: card.id,
          amount: plan.totalAmount,
          description: movement.description,
          spentAt: plan.originalDate,
          installmentCount: plan.totalInstallments,
          category: movement.category,
          status: movement.appStatus,
          source: 'movement_import',
          sourceEventId,
        })
      if (!result.ok) errors.push(`${movement.description}: ${result.error.message ?? 'Bilinmeyen hata.'}`)
      else importedCount++
    }

    for (const item of toCancel) {
      const result = await cancelCardExpense(item.expense.id)
      if (!result.ok) errors.push(`${item.expense.description ?? 'Harcama'} iptal: ${result.error.message ?? 'Bilinmeyen hata.'}`)
      else cancelledCount++
    }

    // Banka'nın kesinleştirdiği (posted) eşleşen provizyonları terfi ettir: yeni
    // satır yerine mevcut provizyon "posted" olur → mükerrer yok, tek otoriter kayıt.
    for (const promotion of provisionPromotions) {
      const result = await applyCardProvision(promotion.id, 'post')
      if (!result.ok) errors.push(`${promotion.description} terfi: ${result.error.message ?? 'Bilinmeyen hata.'}`)
      else promotedCount++
    }

    if (!importedCount && !cancelledCount && !promotedCount) {
      setApplyError(`İşlem başarısız: ${errors[0] ?? 'Bilinmeyen hata.'}`)
      setApplying(false)
      return
    }

    if (matchDriftTL !== 0) {
      const correction = await postCardDebtCorrection(
        card.id,
        -matchDriftTL,
        `Hareket import eşleşmelerindeki tutar farkı düzeltmesi (${matches.length} işlem, toplam ${matchDriftTL > 0 ? '+' : ''}${roundTL(matchDriftTL)} TL fark)`,
      )
      if (!correction.error) setDriftCorrected(true)
    }

    const reconciliation = await reconcileCardPaymentExpenses()
    if (!reconciliation.ok) errors.push(reconciliation.error.message)
    const parts: string[] = []
    if (importedCount) parts.push(`${importedCount} hareket içe aktarıldı`)
    if (promotedCount) parts.push(`${promotedCount} provizyon kesinleşti`)
    if (cancelledCount) parts.push(`${cancelledCount} harcama iptal edildi`)
    setResultMessage(parts.join(', ') + (errors.length ? ` · ${errors.join('; ')}` : ''))
    setApplying(false)
    await loadAppDebtAfterImport()
    setStep('done')
  }

  /** Mutabakat adımı için import sonrası GÜNCEL app borcunu okur (card prop'u bayat). */
  async function loadAppDebtAfterImport() {
    const result = await fetchCards()
    if (!result.ok) return
    const fresh = result.data.find((row) => row.id === card.id)
    if (fresh) setAppDebtAfterImport(fresh.debt_amount)
  }

  async function handleReconcile(mode: 'save' | 'correct') {
    if (!user || appDebtAfterImport === null) return
    const raw = realDebtInput.trim()
    if (!raw) return

    // parseNumber çift-locale çözer ("1.234,56" ve "1234.56" ikisi de doğru).
    // Eski elle parse noktayı binlik sanıp "1234.56"yı 123456 TL okuyor ve
    // fark ledger'a düzeltme olarak yazılıyordu (denetim 2026-08-12 K6).
    const real = parseNumber(raw)
    if (!/\d/.test(raw) || !Number.isFinite(real) || real < 0) {
      setReconcileError('Geçerli bir tutar gir.')
      return
    }

    setReconcileSaving(true)
    setReconcileError('')

    const drift = computeDrift(appDebtAfterImport, real)

    if (mode === 'correct' && toKurus(drift) !== 0) {
      const note = `Import sonrası mutabakat düzeltmesi: banka farkı ${drift >= 0 ? '+' : ''}${drift.toFixed(2)} TL`
      const { error: rpcError } = await postCardDebtCorrection(card.id, -drift, note)
      if (rpcError) {
        setReconcileError(rpcError.message ?? 'Fark düzeltilemedi.')
        setReconcileSaving(false)
        return
      }
    }

    const corrected = mode === 'correct' && toKurus(drift) !== 0
    // Ölçüm daima düzeltme ÖNCESİ haliyle yazılır (Faz D1); düzeltildiği bilgisi
    // resolution'da durur. Aksi halde "import sonrası fark çıktı" gözlemi kaydın
    // kendisinden silinip mutabakat geçmişi olayı hiç yaşanmamış gösteriyordu.
    const saveResult = await insertAccountReconciliation({
      user_id: user.id,
      card_id: card.id,
      target: 'debt',
      app_amount: appDebtAfterImport,
      real_amount: real,
      drift,
      resolution: corrected ? 'corrected' : toKurus(drift) === 0 ? 'matched' : 'open',
      reconciled_at: new Date().toISOString(),
    })

    setReconcileSaving(false)
    if (!saveResult.ok) {
      setReconcileError(saveResult.error.message ?? 'Karşılaştırma kaydedilemedi. Tekrar dene.')
      return
    }
    setReconcileDone(corrected ? 'corrected' : 'matched')
  }

  const totalSelectedActions = selectedImport.size + selectedCancel.size + selectedInstallments.size
  const bankOnlyTotal = sumTL(bankOnly.map(({ movement }) => movement.amount))
  const appOnlyTotal = sumTL(appOnly.map(({ expense }) => expense.amount))

  // Escape yalnız işlem sürmüyorken kapatır (bkz. StatementImportModal).
  const dialogRef = useDialogA11y<HTMLDivElement>(true, () => {
    if (!applying && !parsing) onClose()
  })

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-[var(--overlay)] backdrop-blur-sm sm:items-center sm:p-6">
      {/* Diyalog sözleşmesi elle kuruluyor — kardeş StatementImportModal ile aynı
          gerekçe ve aynı `useDialogA11y` hook'u (denetim 2026-08-12 §6). */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        data-navigation-busy={applying || parsing || undefined}
        aria-labelledby="movement-import-title"
        className="max-h-[88svh] w-full max-w-2xl overflow-x-hidden overflow-y-auto rounded-t-2xl bg-raised pb-[env(safe-area-inset-bottom)] focus:outline-none sm:max-h-[92svh] sm:rounded-2xl sm:pb-0"
      >
        {/* Mobilde bottom-sheet: tutamak biçimin kendisini anlatır. */}
        <span aria-hidden="true" className="mx-auto mt-3 block h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden" />
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line-strong bg-raised px-4 py-3 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2">
            <Scale size={16} className="shrink-0 text-primary" aria-hidden="true" />
            <span id="movement-import-title" className="break-words text-sm font-semibold text-ink">Hareket karşılaştırması</span>
            <span className="hidden rounded-md bg-page px-2 py-0.5 text-xs font-bold text-ink-muted sm:inline">
              {card.card_name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { if (!(applying || parsing)) onClose() }}
            disabled={applying || parsing}
            aria-label="Kapat"
            className="tap-target grid size-7 place-items-center rounded-lg hover:bg-black/[.03] dark:hover:bg-white/[.04]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Upload step */}
        {step === 'upload' && (
          <div className="space-y-4 p-4">
            {isMobileDevice() ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-line-strong bg-page p-6 text-center">
                <Monitor size={32} className="text-ink-muted" />
                <p className="text-sm font-bold text-ink">Bu özellik masaüstü tarayıcıda kullanılabilir</p>
                <p className="text-xs text-ink-muted">
                  PDF işleme altyapısı mobil tarayıcılarda desteklenmiyor. Lütfen bilgisayarından dene.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm text-ink-muted">
                  DenizBank internet bankacılığından alınan kredi kartı hareket PDF&apos;ini seç.
                  {' '}Banka hareketleri ile app kayıtları karşılaştırılacak.
                </p>

                <p className="rounded-xl border border-success/20 bg-success/8 p-3 text-xs text-success">
                  Güvenli eşleştirme kullanılır; geçmiş kayıtlar silinmez, yalnız eksik seçili hareketler eklenir.
                </p>

                <button
                  type="button"
                  disabled={parsing}
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line-strong bg-page p-6 transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:opacity-60"
                >
                  {parsing ? (
                    <Loader2 size={24} className="animate-spin text-primary" />
                  ) : (
                    <FileUp size={24} className="text-ink-muted" />
                  )}
                  <span className="text-sm font-bold text-ink">
                    {parsing ? 'PDF okunuyor...' : 'PDF seç'}
                  </span>
                  <span className="text-xs text-ink-muted">DenizBank İnternet Bankacılığı.pdf</span>
                </button>

                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void handleFile(file)
                  }}
                />
              </>
            )}

            {parseError && (
              <p className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle size={15} className="shrink-0" />
                {parseError}
              </p>
            )}
          </div>
        )}

        {step === 'review' && (
          <div className="flex max-h-[76vh] flex-col">
            {/* Summary */}
            <div className="space-y-3 border-b border-line-strong p-4">
              <div className="grid grid-cols-2 gap-2 text-xs min-[560px]:grid-cols-4">
                <div className="rounded-lg bg-success/10 p-2.5">
                  <p className="font-bold text-success">Eşleşen</p>
                  <p className="mt-0.5 font-black text-ink">{matched.length}</p>
                </div>
                <div className="rounded-lg bg-info/10 p-2.5">
                  <p className="font-bold text-info">Sadece bankada</p>
                  <p className="mt-0.5 font-black text-ink">{bankOnly.length}</p>
                </div>
                <div className="rounded-lg bg-warning/10 p-2.5">
                  <p className="font-bold text-warning">Sadece app'te</p>
                  <p className="mt-0.5 font-black text-ink">{appOnly.length}</p>
                </div>
                <div className="rounded-lg bg-page p-2.5">
                  <p className="font-bold text-ink-muted">Manuel</p>
                  <p className="mt-0.5 font-black text-ink">{manualReview.length}</p>
                </div>
              </div>

              {periodLabel && (
                <p className="text-[11px] font-bold text-ink-muted">Dönem: {periodLabel}</p>
              )}

              {payments.length > 0 && (
                <p className="flex items-start gap-2 rounded-lg bg-info/10 p-2.5 text-[11px] font-medium text-info">
                  <AlertCircle size={13} className="mt-0.5 shrink-0" />
                  {payments.length} ödeme satırı harcama olarak aktarılmadı.
                </p>
              )}

              {plannedPaymentMatches.length > 0 && (
                <p className="flex items-start gap-2 rounded-lg bg-success/10 p-2.5 text-[11px] font-medium text-success">
                  <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
                  {plannedPaymentMatches.length} satır planlı ödeme ile eşleşti.
                </p>
              )}

              {ignoredRows.length > 0 && (
                <div className="rounded-lg border border-warning/30 bg-warning/10 p-2.5">
                  <div className="flex items-start gap-2 text-[11px] font-bold text-warning">
                    <AlertCircle size={13} className="mt-0.5 shrink-0" />
                    <span className="flex-1">
                      {ignoredRows.length} satır okunamadı ve içe aktarılmadı. Tutar farkı görürsen sebebi bu olabilir.
                    </span>
                    <button
                      type="button"
                      onClick={() => setIgnoredOpen((open) => !open)}
                      className="shrink-0 underline underline-offset-2"
                    >
                      {ignoredOpen ? 'Gizle' : 'Satırları gör'}
                    </button>
                  </div>
                  {ignoredOpen && (
                    <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto">
                      {ignoredRows.map((line, index) => (
                        <li
                          key={`${index}-${line.slice(0, 24)}`}
                          className="break-all rounded bg-page px-2 py-1 font-mono text-[10px] text-ink-muted"
                        >
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              {/* ── Matched section (collapsible) ── */}
              {matches.length > 0 && (
                <div className="border-b border-line-strong">
                  <button
                    type="button"
                    onClick={() => setShowMatched((v) => !v)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                    aria-expanded={showMatched}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-success">Eşleşen kayıtlar ({matches.length})</span>
                      <span className="mt-0.5 block text-[11px] text-ink-muted">
                        {provisionPromotions.length > 0
                          ? `Banka hareketi ile app kaydı uyuşuyor. ${provisionPromotions.length} provizyon kesinleşmiş olarak işaretlenecek.`
                          : 'Banka hareketi ile uygulamadaki kayıt uyuşuyor. İşlem gerekmiyor.'}
                      </span>
                    </span>
                    <ChevronDown size={16} className={`shrink-0 text-ink-muted transition-transform ${showMatched ? 'rotate-180' : ''}`} />
                  </button>
                  {showMatched && (
                    <div className="max-h-60 overflow-y-auto">
                      {matches.map(({ movement, expense }, index) => (
                        <div
                          key={`match-${movement.date}-${movement.amount}-${index}`}
                          className="border-b border-line-strong px-4 py-2.5"
                        >
                          <div className="flex items-start gap-3">
                            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-success" />
                            <div className="min-w-0 flex-1">
                              <div className="grid gap-1 min-[500px]:grid-cols-2">
                                <div className="min-w-0">
                                  <p className="text-[10px] font-bold uppercase text-info">Banka</p>
                                  <p className="truncate text-xs font-bold text-ink">{movement.description}</p>
                                  <p className="text-[11px] text-ink-muted">
                                    {formatShortDate(movement.date)} · {formatAmount(movement.amount)}
                                  </p>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[10px] font-bold uppercase text-primary">App</p>
                                  <p className="truncate text-xs font-bold text-ink">{expense.description || 'Açıklama yok'}</p>
                                  <p className="text-[11px] text-ink-muted">
                                    {formatShortDate(expense.spent_at)} · {formatAmount(expense.amount)} · {appExpenseStatusLabel(expense.status)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── Bank only section (importable) ── */}
              {bankOnly.length > 0 && (
                <div className="border-b border-line-strong">
                  <div className="flex items-center justify-between px-4 py-2">
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-info">Sadece bankada ({bankOnly.length})</span>
                      <span className="mt-0.5 block text-[11px] text-ink-muted">
                        PDF'te var ama app'te yok — seçtiklerini içe aktar. Toplam {formatAmount(bankOnlyTotal)}
                      </span>
                    </div>
                    <button type="button" onClick={toggleImportAll} className="shrink-0 text-xs font-bold text-primary">
                      {selectedImport.size === bankOnly.length ? 'Kaldır' : 'Tümünü seç'}
                    </button>
                  </div>
                  {bankOnly.map((item) => {
                    const { movement, plannedPayment } = item
                    const isSelected = selectedImport.has(item.selectionKey)
                    return (
                      <button
                        type="button"
                        key={item.selectionKey}
                        onClick={() => toggleImportRow(item.selectionKey)}
                        aria-pressed={isSelected}
                        className="flex w-full cursor-pointer items-center gap-3 border-b border-line-strong px-4 py-2.5 text-left hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                      >
                        <span
                          aria-hidden="true"
                          className={`grid size-4 shrink-0 place-items-center rounded border ${
                            isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-line-strong bg-page'
                          }`}
                        >
                          {isSelected ? <Check size={12} strokeWidth={3} /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="grid gap-1 min-[500px]:grid-cols-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-info">Banka</p>
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <p className="min-w-0 truncate text-xs font-bold text-ink">{movement.description}</p>
                                <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${statusClassName(movement)}`}>
                                  {statusLabel(movement)}
                                </span>
                                {plannedPayment && (
                                  <span className="rounded-md bg-info/10 px-1.5 py-0.5 text-[10px] font-black text-info">Planlı</span>
                                )}
                              </div>
                              <p className="text-[11px] text-ink-muted">
                                {formatShortDate(movement.date)} · {movement.category}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-primary">App</p>
                              <p className="text-xs italic text-ink-muted">Kayıt yok</p>
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-right text-xs font-black text-ink">
                          {formatAmount(movement.amount)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* ── App only section (cancellable) ── */}
              {appOnly.length > 0 && (
                <div className="border-b border-line-strong">
                  <div className="flex items-center justify-between px-4 py-2">
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-warning">Sadece app'te ({appOnly.length})</span>
                      <span className="mt-0.5 block text-[11px] text-ink-muted">
                        App'te var ama bankada yok — çift sayılmış olabilir. Toplam {formatAmount(appOnlyTotal)}
                      </span>
                    </div>
                    <button type="button" onClick={toggleCancelAll} className="shrink-0 text-xs font-bold text-warning">
                      {selectedCancel.size === appOnly.length ? 'Kaldır' : 'Tümünü seç'}
                    </button>
                  </div>
                  {appOnly.map((item) => {
                    const { expense } = item
                    const isSelected = selectedCancel.has(item.selectionKey)
                    return (
                      <button
                        type="button"
                        key={item.selectionKey}
                        onClick={() => toggleCancelRow(item.selectionKey)}
                        aria-pressed={isSelected}
                        className="flex w-full cursor-pointer items-center gap-3 border-b border-line-strong px-4 py-2.5 text-left hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                      >
                        <span
                          aria-hidden="true"
                          className={`grid size-4 shrink-0 place-items-center rounded border ${
                            isSelected ? 'border-warning bg-warning text-white' : 'border-line-strong bg-page'
                          }`}
                        >
                          {isSelected ? <XCircle size={12} strokeWidth={3} /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="grid gap-1 min-[500px]:grid-cols-2">
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-info">Banka</p>
                              <p className="text-xs italic text-ink-muted">Kayıt yok</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] font-bold uppercase text-primary">App</p>
                              <p className="min-w-0 truncate text-xs font-bold text-ink">{expense.description || 'Açıklama yok'}</p>
                              <p className="text-[11px] text-ink-muted">
                                {formatShortDate(expense.spent_at)} · {expense.category || ''} · {appExpenseStatusLabel(expense.status)}
                              </p>
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-right text-xs font-black text-ink">
                          {formatAmount(expense.amount)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* ── Manual review (installments) ── */}
              {manualReview.length > 0 && (
                <div className="border-b border-line-strong">
                  <div className="px-4 py-2">
                    <span className="text-xs font-bold text-ink-muted">Taksit planını doğrula ({manualReview.length})</span>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Banka toplam taksit sayısını vermiyor. Toplamı gir; tarih ve önceki/gelecek durumları otomatik kurulacak.
                    </p>
                  </div>
                  <div className="max-h-44 overflow-y-auto">
                    {manualReview.map((movement, manualIndex) => {
                      const movementIndex = allMovements.indexOf(movement)
                      const totalCount = installmentCounts.get(movementIndex) ?? 0
                      const validCount = totalCount >= movement.installmentNo
                      const selected = selectedInstallments.has(movementIndex)
                      const hint = planHints.get(movementIndex)
                      const plan = validCount
                        ? buildImportedInstallmentPlan({
                          originalDate: movement.date,
                          installmentNo: movement.installmentNo,
                          totalInstallments: totalCount,
                          installmentAmount: movement.amount,
                        })
                        : null

                      return (
                        <div
                          key={`manual-${movement.date}-${movement.description}-${manualIndex}`}
                          className="border-b border-line-strong px-4 py-2.5"
                        >
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              disabled={!validCount}
                              onClick={() => toggleInstallmentRow(movementIndex)}
                              aria-pressed={selected}
                              className={`grid size-5 shrink-0 place-items-center rounded border ${
                                selected ? 'border-primary bg-primary text-primary-foreground' : 'border-line-strong bg-page'
                              } disabled:cursor-not-allowed disabled:opacity-40`}
                              aria-label={`${movement.description} taksit planını içe aktar`}
                            >
                              {selected ? <Check size={12} strokeWidth={3} /> : null}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-ink">{movement.description}</p>
                              <p className="text-[11px] text-ink-muted">
                                {/* Kart no yalnız çok kartlı PDF'te gelir (bkz. CARD_COLUMNS_PATTERN);
                                    yoksa sarkan "**** " basma. */}
                                İşlem {formatShortDate(movement.date)} · {movement.installmentNo}. taksit
                                {movement.cardLastFour ? ` · **** ${movement.cardLastFour}` : ''}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-black text-ink">{formatAmount(movement.amount)}</span>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2 pl-8 text-[11px]">
                            <label className="flex items-center gap-1 font-bold text-ink">
                              Toplam
                              <input
                                type="number"
                                min={movement.installmentNo}
                                max={60}
                                placeholder="?"
                                value={totalCount || ''}
                                onChange={(event) => {
                                  const value = event.target.value
                                    ? Math.max(movement.installmentNo, Number(event.target.value))
                                    : undefined
                                  setInstallmentCounts((previous) => {
                                    const next = new Map(previous)
                                    if (value) next.set(movementIndex, value)
                                    else next.delete(movementIndex)
                                    return next
                                  })
                                  setSelectedInstallments((previous) => {
                                    const next = new Set(previous)
                                    next.delete(movementIndex)
                                    return next
                                  })
                                }}
                                className="w-14 rounded border border-line-strong bg-page px-1.5 py-1 text-center font-bold text-ink"
                              />
                            </label>
                            {plan ? (
                              <span className="text-ink-muted">
                                Bu taksit {formatShortDate(plan.currentInstallmentDate)} · önceki {plan.paidInstallments} ödendi · kalan {plan.remainingInstallments}
                              </span>
                            ) : (
                              <span className="text-warning">Aktarmak için toplam taksit sayısını gir.</span>
                            )}
                          </div>
                          {/* Aynı satıcı için zaten plan varsa uyar: farklı adet girmek
                              aynı alışverişe ikinci bir plan açar (2026-08-16 vakası). */}
                          {hint ? (
                            <p className="mt-1.5 flex items-start gap-1.5 pl-8 text-[11px] font-medium text-info">
                              <AlertCircle size={12} className="mt-0.5 shrink-0" />
                              <span>
                                Bu satıcı için zaten <strong>{hint.installmentCount} taksitlik</strong> bir plan var
                                {hint.knownInstallmentNo > 0 ? ` (${hint.knownInstallmentNo}. taksite kadar kayıtlı)` : ''}.
                                Toplamı farklı girersen aynı alışveriş için ikinci bir plan açılır.
                              </span>
                            </p>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* All reconciled */}
              {bankOnly.length === 0 && appOnly.length === 0 && manualReview.length === 0 && (
                <div className="p-6 text-center">
                  <CheckCircle2 size={32} className="mx-auto text-success" />
                  <p className="mt-2 text-sm font-bold text-ink">Tüm hareketler eşleşiyor</p>
                  <p className="mt-1 text-xs text-ink-muted">Tutarlar uyuşuyor.</p>
                </div>
              )}
            </div>

            {/* Action bar */}
            {applyError && (
              <p className="mx-4 mt-2 flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle size={13} className="shrink-0" />
                {applyError}
              </p>
            )}

            <div className="border-t border-line-strong p-4">
              {totalSelectedActions > 0 ? (
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => void handleApply()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground disabled:opacity-55"
                >
                  {applying && <Loader2 size={15} className="animate-spin" />}
                  {applying ? 'Uygulanıyor...' : (
                    <>
                      {selectedImport.size > 0 && `${selectedImport.size} içe aktar`}
                      {selectedImport.size > 0 && selectedCancel.size > 0 && ' · '}
                      {selectedCancel.size > 0 && `${selectedCancel.size} iptal et`}
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground"
                >
                  Kapat
                </button>
              )}
            </div>
          </div>
        )}

        {/* Done step */}
        {step === 'done' && (
          <div className="space-y-3 p-6 text-center">
            <CheckCircle2 size={40} className="mx-auto text-success" />
            <p className="text-base font-black text-ink">{resultMessage}</p>
            <p className="text-sm text-ink-muted">Kart bakiyesi güncellendi.</p>
            {driftCorrected && (
              <p className="text-sm text-info">
                Eşleşen işlemlerdeki {formatAmount(Math.abs(matchDriftTL))} tutar farkı otomatik düzeltildi.
              </p>
            )}

            {/* Akış-içi mutabakat: doğrulama için ayrı ekrana gitmeye gerek yok. */}
            {appDebtAfterImport !== null && (
              <div className="mt-1 rounded-xl border border-line-strong bg-page p-3 text-left">
                {reconcileDone ? (
                  <p className="flex items-start gap-2 text-sm font-bold text-success">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                    {reconcileDone === 'corrected'
                      ? 'Fark düzeltildi ve karşılaştırma kaydedildi.'
                      : 'Karşılaştırma kaydedildi. Uygulama ve banka tutarları aynı.'}
                  </p>
                ) : (
                  <>
                    <p className="text-xs font-bold uppercase text-ink-muted">Son kontrol</p>
                    <p className="mt-1 text-sm text-ink">
                      App'teki güncel borç:{' '}
                      <span className="font-black tabular-nums">{formatAmount(appDebtAfterImport)}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Bankadaki gerçek borcu yaz; import doğru okumuş mu şimdi anlaşılır.
                    </p>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={realDebtInput}
                      onChange={(event) => setRealDebtInput(event.target.value)}
                      placeholder="Bankadaki gerçek borç"
                      aria-label="Bankadaki gerçek borç"
                      className="mt-2 w-full rounded-lg border border-line-strong bg-page px-3 py-2 text-sm tabular-nums"
                    />
                    {reconcileError && <p className="mt-1.5 text-xs font-medium text-destructive">{reconcileError}</p>}
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReconcile('save')}
                        disabled={reconcileSaving || !realDebtInput.trim()}
                        className="min-h-10 rounded-lg border border-line-strong bg-raised px-3 py-2 text-xs font-bold text-ink disabled:opacity-50"
                      >
                        {reconcileSaving ? 'Kaydediliyor...' : 'Farkı kaydet'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReconcile('correct')}
                        disabled={reconcileSaving || !realDebtInput.trim()}
                        className="min-h-10 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                      >
                        Farkı düzelt
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onSuccess}
              className="mt-2 w-full rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground"
            >
              Tamam
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
