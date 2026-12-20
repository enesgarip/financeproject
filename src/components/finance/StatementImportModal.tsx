import { FileUp, X, CheckCircle2, AlertCircle, Loader2, FileText, ChevronDown } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useBodyScrollLock } from '../ui/use-body-scroll-lock'
import { useDialogA11y } from '../ui/use-dialog-a11y'
import { invalidateCategoryMemory, useCategoryMemory } from '../../hooks/useCategoryMemory'
import {
  fetchCardExpenseMatchRows,
  listStatementVersions,
  restoreStatementVersion,
  fetchCardPaymentMatchRows,
  reconcileCardPaymentExpenses,
  replaceCardStatementImport,
  type CardStatementReplaceAction,
  type ExpenseMatchRow,
  type PaymentMatchRow,
} from '../../data/repositories/cardsRepo'
import { fetchAllCardAliases } from '../../data/repositories/cardAliasesRepo'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { Card, StatementVersion } from '../../types/database'
import { getCardStatementPeriod } from '../../utils/cardStatement'
import { dateRangeFromIsoDates, rowsInReviewPeriod } from '../../utils/importReviewPeriod'
import {
  parseDenizBankStatement,
  type ParsedTransaction,
  type ParsedStatementAdjustment,
} from '../../utils/denizBankStatementParser'
import {
  isDenizBankMovementPdf,
  matchDenizBankMovementPayments,
  type ParsedDenizBankMovement,
} from '../../utils/denizBankMovementParser'
import { parseYapiKrediStatement } from '../../utils/yapiKrediStatementParser'
import { resolveStatementImportAction, type StatementImportAction } from '../../utils/statementImportPlan'
import { reviewStatementRows, statementBalances, statementCardCheck } from '../../utils/statementReview'
import { expenseCategories } from '../../utils/categories'
import { checkInstallmentNotation } from '../../utils/importedInstallmentPlan'
import { parseStatementText } from '../../lib/statementParseClient'
import { extractPdfText } from '../../lib/pdfText'
import { CardExpenseHistorySection } from './CardExpenseHistorySection'
import { StatementSubscriptionDiscovery } from './SubscriptionDiscoveryPanel'
import { importedRowEventIds, sha256Hex } from '../../utils/sourceEventId'

/**
 * App'e güvenle otomatik aktarılabilen işlem mi?
 * - Peşin/tek çekim → her zaman aktarılabilir.
 * - Taksitli (toplam sayı biliniyor) → aktarılabilir. 1. taksit tam plan kurar;
 *   plan-ortası (no>1) carryover RPC ile yalnız cari ve gelecek açık planı kurar;
 *   son taksit (no=count) tek ödeme olarak eklenir.
 * - Toplam sayısı bilinmeyen → manuel kontrol.
 */
function isImportable(tx: ParsedTransaction): boolean {
  if (!tx.isInstallment) return true
  if (!Number.isInteger(tx.installmentCount) || tx.installmentCount <= 1 || tx.installmentNo > tx.installmentCount) return false
  // Notasyon kendi içinde tutarsızsa (kalan ≠ aylık × kalan-adet) adet yanlış
  // okunmuş olabilir → otomatik yazma, manuel doğrulamaya düşür.
  if (tx.remainingDebt != null) {
    return checkInstallmentNotation({
      installmentAmount: tx.amount,
      installmentNo: tx.installmentNo,
      totalInstallments: tx.installmentCount,
      remainingDebt: tx.remainingDebt,
    }).consistent
  }
  return true
}

// ── Component ─────────────────────────────────────────────────────────────

type Step = 'upload' | 'review' | 'success'

type StatementImportRow = {
  selectionKey: string
  sourceEventId: string
  transaction: ParsedTransaction
  plannedPayment: PaymentMatchRow | null
}

type StatementAdjustmentRow = {
  selectionKey: string
  adjustment: ParsedStatementAdjustment
}

// Manuel kontrol gereken (toplam taksiti belirsiz) satır; sourceEventId'yi
// taşır ki inline "elle ekle" idempotent olsun (aynı PDF iki kez yüklense çift
// kayıt olmaz).
type ManualReviewRow = {
  key: string
  transaction: ParsedTransaction
  sourceEventId: string
}

type Props = {
  card: Card
  onClose: () => void
  onSuccess: () => void
}

function transactionMovementAdapter(tx: ParsedTransaction, index: number): ParsedDenizBankMovement {
  return {
    bankStatus: 'posted',
    appStatus: 'posted',
    date: tx.date,
    description: tx.description,
    detail: '',
    cardNo: '',
    cardLastFour: '',
    cardType: '',
    amount: tx.amount,
    bonus: 0,
    category: tx.category,
    isInstallment: tx.isInstallment,
    installmentNo: tx.installmentNo,
    installmentCount: tx.installmentCount,
    rawLine: String(index),
  }
}

function attachPlannedPayments(
  transactions: ParsedTransaction[],
  plannedPayments: PaymentMatchRow[],
  cardId: string,
  sourceEventIds: ReadonlyMap<ParsedTransaction, string>,
): StatementImportRow[] {
  const movementRows = transactions
    .map((transaction, index) => ({ transaction, index }))
    .filter(({ transaction }) => !transaction.isInstallment)
    .map(({ transaction, index }) => transactionMovementAdapter(transaction, index))
  const paymentMatchResult = matchDenizBankMovementPayments(movementRows, plannedPayments, cardId)
  const paymentByIndex = new Map<number, PaymentMatchRow>(
    paymentMatchResult.matches.map(({ movement, payment }) => [Number(movement.rawLine), payment as PaymentMatchRow]),
  )

  return transactions.map((transaction, index) => ({
    selectionKey: `${index}:${transaction.date}:${transaction.amount}:${transaction.description}:${transaction.installmentNo}:${transaction.installmentCount}`,
    sourceEventId: sourceEventIds.get(transaction)!,
    transaction,
    plannedPayment: paymentByIndex.get(index) ?? null,
  }))
}

function attachStatementAdjustments(adjustments: ParsedStatementAdjustment[]): StatementAdjustmentRow[] {
  return adjustments.map((adjustment, index) => ({
    selectionKey: `adjustment:${index}:${adjustment.date}:${adjustment.amount}:${adjustment.description}`,
    adjustment,
  }))
}

/**
 * Plancının (resolveStatementImportAction) verdiği aksiyonu atomik yeniden
 * kurulum (replaceCardStatementImport) aksiyonuna çevirir. needs-review satırı
 * güvenle yazılamaz → null döner, çağıran manuel doğrulamaya düşürür.
 */
function toReplaceAction(
  action: StatementImportAction,
  row: Pick<StatementImportRow, 'transaction' | 'sourceEventId'>,
): CardStatementReplaceAction | null {
  const common = {
    description: row.transaction.description,
    category: row.transaction.category,
    sourceEventId: row.sourceEventId,
  }
  switch (action.kind) {
    case 'payment':
      return { ...action, sourceEventId: row.sourceEventId }
    case 'expense':
      return { ...action, ...common }
    case 'carryover':
      return { ...action, ...common }
    case 'needs-review':
      return null
  }
}

export function StatementImportModal({ card, onClose, onSuccess }: Props) {
  const { formatAmount } = useBalancePrivacy()
  // Modal açıkken arka plan sayfasının kaymasını engelle (ortak kilit kalıbı).
  useBodyScrollLock(true)

  const [step, setStep] = useState<Step>('upload')
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [history, setHistory] = useState<StatementVersion[] | null>(null)
  const [confirmRestore, setConfirmRestore] = useState(false)

  async function loadHistory() {
    setParseError('')
    setConfirmRestore(false)
    const result = await listStatementVersions(card.id)
    if (result.ok) setHistory(result.data)
    else setParseError(result.error.message)
  }

  async function restore(version: StatementVersion) {
    if (!confirmRestore || importing || parsing || version.restore_amount == null) return
    setImporting(true)
    const result = await restoreStatementVersion(card.id, version.version_id)
    setImporting(false)
    if (!result.ok) {
      setHistory(null)
      setConfirmRestore(false)
      setParseError(result.error.message)
      return
    }
    invalidateCategoryMemory()
    onSuccess()
  }
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')

  const [statementTotal, setStatementTotal] = useState(0)
  const [statementDate, setStatementDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [periodExpenses, setPeriodExpenses] = useState<ExpenseMatchRow[]>([])
  const [periodLabel, setPeriodLabel] = useState('')
  const [importRows, setImportRows] = useState<StatementImportRow[]>([])
  const [adjustments, setAdjustments] = useState<StatementAdjustmentRow[]>([])
  const [manualReview, setManualReview] = useState<ManualReviewRow[]>([])

  const [balances, setBalances] = useState<ReturnType<typeof statementBalances>>()
  const [checks, setChecks] = useState<ReturnType<typeof reviewStatementRows>>([])
  const [unknownCard, setUnknownCard] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [onlyIssues, setOnlyIssues] = useState(false)
  const [edits, setEdits] = useState<{ id: string, title: string, before: string, after: string }[]>([])
  const categories = new Map(edits.map(edit => [edit.id, edit.after]))
  const issueCount = checks.filter(row => row.needsCheck).length
  const totalMismatch = balances && (!balances.header.consistent || !balances.lines.consistent)
  const needsConfirmation = unknownCard || totalMismatch || issueCount > 0 || manualReview.length > 0
  const close = step === 'success' ? onSuccess : onClose
  const [importedCount, setImportedCount] = useState(0)

  // Manuel taksitlere inline "elle ekle" (toplam adet girilince importable).
  const [manualDrafts, setManualDrafts] = useState<Record<string, string>>({})
  const [manualAddedKeys, setManualAddedKeys] = useState<Set<string>>(new Set())
  const [manualError, setManualError] = useState('')

  const [showAppExpenses, setShowAppExpenses] = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)
  // Geçmiş harcamalardan öğrenilen kategori hafızası: import önerileri de
  // kullanıcının düzeltmelerinden faydalansın (yalnız keyword sözlüğü değil).
  const categoryMemory = useCategoryMemory()

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setParseError('Lütfen bir PDF dosyası seçin.')
      return
    }

    setParsing(true)
    setParseError('')

    try {
      const text = await extractPdfText(file)

      // İnternet bankacılığındaki hareket tablosu ekstre değildir: kesim/vade
      // ve dönem borcu taşımadığı için atomik ekstre yeniden kurulumu yapılamaz.
      // Gemini'ye göndermeden kullanıcıyı doğru, cihaz-içi akışa yönlendir.
      if (isDenizBankMovementPdf(text)) {
        setParseError('Bu dosya ekstre değil, kart hareketleri çıktısı. Kartlar ekranındaki “Hareketleri karşılaştır” seçeneğini kullan.')
        return
      }

      let parsed = parseDenizBankStatement(text, categoryMemory)

      // DenizBank tanınmadıysa YapıKredi'yi dene (cihaz-içi, metin sunucuya gitmez).
      if (!parsed.totalDebt && !parsed.transactions.length) {
        parsed = parseYapiKrediStatement(text, categoryMemory)
      }

      // O da tanınmadıysa banka-bağımsız çözümleyiciye düş (Y3): metin
      // parse-statement edge fonksiyonuna (Gemini) gönderilir.
      if (!parsed.totalDebt && !parsed.transactions.length) {
        parsed = await parseStatementText(text, categoryMemory)
      }

      const artifactHash = await sha256Hex(text)
      const rowEventIds = await importedRowEventIds(artifactHash, parsed.transactions.map((transaction) => JSON.stringify({
        date: transaction.date,
        amount: transaction.amount,
        description: transaction.description,
        installmentNo: transaction.installmentNo,
        installmentCount: transaction.installmentCount,
      })))
      const sourceEventIds = new Map(
        parsed.transactions.map((transaction, index) => [transaction, rowEventIds[index]!] as const),
      )

      if (!parsed.totalDebt && !parsed.transactions.length) {
        setParseError('Ekstre okunamadı veya desteklenmeyen bir format.')
        setParsing(false)
        return
      }

      setStatementTotal(parsed.totalDebt)
      setStatementDate(parsed.statementDate)
      setDueDate(parsed.dueDate)
      const aliases = await fetchAllCardAliases()
      const cardCheck = statementCardCheck(card.id, parsed.cardLastFour, aliases.ok ? aliases.data : [])
      if (cardCheck === 'mismatch') {
        setParseError('Ekstredeki kartın son dört hanesi seçilen kartla uyuşmuyor. Kartı, kayıtlı kart numaralarını veya PDF dosyasını kontrol et.')
        return
      }
      setUnknownCard(cardCheck === 'unknown')
      setBalances(statementBalances(parsed))

      // Load existing app expenses once: the period history panel shares the
      // same snapshot as the import review.
      const [expensesResult, paymentsResult] = await Promise.all([
        fetchCardExpenseMatchRows(card.id),
        fetchCardPaymentMatchRows(card.id),
      ])
      if (!expensesResult.ok) {
        setParseError(expensesResult.error.message ?? 'Kart harcamaları yüklenemedi.')
        setParsing(false)
        return
      }
      if (!paymentsResult.ok) {
        setParseError(paymentsResult.error.message ?? 'Planlı ödemeler yüklenemedi.')
        setParsing(false)
        return
      }
      const expenses = expensesResult.data
      const fallbackPeriod = dateRangeFromIsoDates(parsed.transactions.map((tx) => tx.date))
      const periodAnchor = parsed.statementDate || fallbackPeriod?.end || null
      const cardPeriod = getCardStatementPeriod(card, periodAnchor)
      const reviewPeriod = cardPeriod
        ? { start: cardPeriod.periodStart, end: cardPeriod.periodEnd, label: cardPeriod.periodLabel }
        : fallbackPeriod

      setPeriodLabel(reviewPeriod?.label ?? '')
      setPeriodExpenses(rowsInReviewPeriod(expenses, reviewPeriod))

      const importable = parsed.transactions.filter(isImportable)
      const manual: ManualReviewRow[] = parsed.transactions
        .filter((tx) => !isImportable(tx))
        .map((transaction, index) => ({
          key: `manual:${index}:${transaction.date}:${transaction.amount}:${transaction.description}`,
          transaction,
          sourceEventId: sourceEventIds.get(transaction)!,
        }))

      const rows = attachPlannedPayments(importable, paymentsResult.data, card.id, sourceEventIds)
      const matches = reviewStatementRows(rows, expenses)
      setChecks(matches)
      setEdits(rows.flatMap((row, i) => {
        const after = matches[i].category
        return !row.plannedPayment && after ? [{
          id: row.sourceEventId, title: row.transaction.description, before: row.transaction.category, after,
        }] : []
      }))
      setImportRows(rows)
      setAdjustments(attachStatementAdjustments(parsed.adjustments ?? []))
      setManualReview(manual)
      setStep('review')
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'PDF işlenirken bir hata oluştu.')
    } finally {
      setParsing(false)
    }
  }, [card, categoryMemory])

  async function handleImport() {
    if (!importRows.length && manualAddedKeys.size === 0 && adjustments.length === 0) return

    if (importing || (needsConfirmation && !confirmed)) return
    if (!statementDate) {
      setImportError('Ekstre kesim tarihi okunamadı; yeniden kurulum başlatılmadı.')
      return
    }

    if (manualAddedKeys.size !== manualReview.length) {
      setImportError('PDF banka kaydı olarak uygulanmadan önce elle girilen tüm taksitleri doğrula.')
      return
    }

    setImporting(true)
    setImportError('')

    const actions: CardStatementReplaceAction[] = []
    for (const item of importRows) {
      const { transaction: tx, plannedPayment } = item
      const action = resolveStatementImportAction({ transaction: tx, plannedPaymentId: plannedPayment?.payment_method === 'manual' ? plannedPayment.id : undefined })
      const replacement = toReplaceAction(action, item)
      if (!replacement) {
        setImportError(`${tx.description}: taksit bilgisi doğrulanmadan yeniden kurulum yapılamaz.`)
        setImporting(false)
        return
      }
      if ('category' in replacement) replacement.category = categories.get(item.sourceEventId) ?? tx.category
      actions.push(replacement)
    }

    for (const row of manualReview) {
      const totalInstallments = Number(manualDrafts[row.key] ?? '')
      const action = resolveStatementImportAction({
        transaction: row.transaction,
        totalInstallmentsOverride: totalInstallments,
      })
      const replacement = toReplaceAction(action, {
        transaction: row.transaction,
        sourceEventId: row.sourceEventId,
      })
      if (!replacement) {
        setImportError(`${row.transaction.description}: elle girilen taksit doğrulanamadı. Eşleştirmeyi kontrol et.`)
        setImporting(false)
        return
      }
      actions.push(replacement)
    }

    for (const item of adjustments) {
      actions.push({
        kind: 'adjustment',
        amount: item.adjustment.amount,
        description: item.adjustment.description,
        spentAt: item.adjustment.date,
        sourceEventId: item.selectionKey,
      })
    }

    const result = await replaceCardStatementImport({
      cardId: card.id,
      statementDate,
      dueDate: dueDate || null,
      bankAmount: statementTotal,
      actions,
    })
    if (!result.ok) {
      setImportError(result.error.message ?? 'Ekstre yeniden kurulamadı.')
      setImporting(false)
      return
    }

    invalidateCategoryMemory()
    const reconciliation = await reconcileCardPaymentExpenses()
    if (!reconciliation.ok) {
      setImportError(`Ekstre kaydedildi; ${reconciliation.error.message}`)
    }
    setImportedCount(actions.length)
    setImporting(false)
    setStep('success')
  }

  function handleAddManual(row: ManualReviewRow) {
    const totalInstallments = Number(manualDrafts[row.key] ?? '')
    if (!Number.isInteger(totalInstallments) || totalInstallments < Math.max(1, row.transaction.installmentNo)) {
      setManualError(`Toplam taksit sayısı en az ${Math.max(1, row.transaction.installmentNo)} olmalı.`)
      return
    }

    setManualError('')
    setConfirmed(false)
    setManualAddedKeys((prev) => new Set(prev).add(row.key))
  }

  function formatShortDate(iso: string) {
    if (!iso) return '-'
    return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${iso}T00:00:00`))
  }

  const importableCount = importRows.length + adjustments.length
  const unresolvedManualCount = manualReview.length - manualAddedKeys.size

  // Escape yalnız işlem sürmüyorken kapatır: içe aktarma yarısında kaçmak
  // kısmi kayıt bırakabilir.
  const dialogRef = useDialogA11y<HTMLDivElement>(true, () => {
    if (!importing && !parsing) close()
  })

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-[var(--overlay)] backdrop-blur-sm sm:items-center sm:p-6">
      {/* Bu modal SimpleModal'a sarılamıyor (kendi sticky başlığı + tam genişlik
          adım gövdeleri var), o yüzden diyalog sözleşmesi elle kuruluyor: aynı
          `useDialogA11y` hook'u, `role="dialog"` + `aria-modal` + `aria-labelledby`.
          Eskiden ham div'di — trap/Escape/rol yoktu (denetim 2026-08-12 §6). */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        data-navigation-busy={importing || parsing || undefined}
        aria-labelledby="statement-import-title"
        className="max-h-[88svh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-t-2xl bg-raised pb-[env(safe-area-inset-bottom)] focus:outline-none sm:max-h-[92svh] sm:rounded-2xl sm:pb-0"
      >
        {/* Mobilde bottom-sheet: tutamak biçimin kendisini anlatır. */}
        <span aria-hidden="true" className="mx-auto mt-3 block h-1 w-9 shrink-0 rounded-full bg-line-strong sm:hidden" />
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line-strong bg-raised px-4 py-3 backdrop-blur">
          <div className="min-w-0 space-y-1">
            <h2 id="statement-import-title" className="flex items-center gap-2 text-base font-semibold text-ink">
              <FileText size={16} className="shrink-0 text-primary" aria-hidden="true" />
              Ekstre İçe Aktar
            </h2>
            <p className="wrap-anywhere text-xs font-medium text-ink-muted">
              **** {card.card_name}
            </p>
          </div>
          <button
            type="button"
            onClick={() => { if (!(importing || parsing)) close() }}
            disabled={importing || parsing}
            aria-label="Kapat"
            className="interaction-press grid size-11 shrink-0 place-items-center rounded-lg border border-line-strong bg-page text-ink-muted hover:bg-primary/8 hover:text-ink"
          >
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {/* Upload step */}
        {step === 'upload' && (
          <div className="p-4 space-y-4">
            <p className="text-sm text-ink-muted">
              Kredi kartı ekstre PDF'ini yükle. DenizBank ve YapıKredi ekstreleri tamamen
              cihazında okunur; diğer bankalarda metin yalnız çözümleme için sunucuya gönderilir, saklanmaz.
            </p>

            <button
              type="button"
              disabled={parsing || importing}
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line-strong bg-page p-6 transition hover:bg-black/[.03] dark:hover:bg-white/[.04] disabled:opacity-60"
            >
              {parsing ? (
                <Loader2 size={24} className="animate-spin text-primary" />
              ) : (
                <FileUp size={24} className="text-ink-muted" />
              )}
              <span className="text-sm font-bold text-ink">
                {parsing ? 'PDF okunuyor…' : 'PDF seç'}
              </span>
              <span className="text-xs text-ink-muted">kk_hesap_ekstresi_*.pdf</span>
            </button>

            <p className="rounded-xl border border-success/20 bg-success/8 p-3 text-xs text-success">
              PDF açık ekstre döneminin kaynak gerçeğidir. Ödenmiş geçmiş ve ekstre tarihinden sonraki hareketler korunarak dönem atomik biçimde yeniden kurulur.
            </p>

            <button type="button" className="min-h-11 font-bold text-primary" disabled={parsing || importing}
              aria-expanded={history !== null} onClick={() => history ? setHistory(null) : void loadHistory()}>
              {history ? 'Geçmişi kapat' : 'İçe aktarma geçmişi'}
            </button>
            {history && <div className="space-y-3 text-xs">
              <p className="text-ink-muted">{history.length ? 'Son 20 kayıt gösterilir. Yalnızca değişmemiş açık dönemde uygun bir önceki sürüme dönebilirsin.' : 'Bu kart için henüz kayıtlı sürüm yok.'}</p>
              {history.map(version => <div key={version.version_id} className="rounded-xl bg-page p-3 space-y-2">
                <div className="flex flex-wrap justify-between gap-2 font-bold">
                  <span>{formatShortDate(version.statement_date)} ekstresi</span>
                  <span>{formatAmount(version.bank_amount)}</span>
                </div>
                <p>{version.restored ? 'Geri alındı' : 'İçe aktarıldı'} · {version.row_count} satır · {new Date(version.created_at).toLocaleString('tr-TR')}</p>
                {version.restore_amount != null && (confirmRestore ? <>
                  <p>Son yüklemenin yerine önceki sürüm uygulanacak. Ekstre borcu {formatAmount(version.restore_amount)} olacak.</p>
                  <button type="button" disabled={importing || parsing} className="min-h-11 font-bold text-destructive" onClick={() => void restore(version)}>
                    {importing ? 'Uygulanıyor…' : 'Önceki sürümü uygula'}
                  </button>
                  <button type="button" className="ml-4 min-h-11" disabled={importing} onClick={() => setConfirmRestore(false)}>Vazgeç</button>
                </> : <button type="button" disabled={parsing || importing} className="min-h-11 font-bold text-primary" onClick={() => setConfirmRestore(true)}>Son yüklemeyi geri al</button>)}
              </div>)}
            </div>}

            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void handleFile(file)
              }}
            />

            {parseError && (
              <p className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle size={15} className="shrink-0" />
                {parseError}
              </p>
            )}
          </div>
        )}

        {/* Review step */}
        {step === 'review' && (
          <div className="flex max-h-[75vh] flex-col">
            <p className="flex items-start gap-2 border-b border-line-strong bg-warning/10 px-4 py-3 text-xs font-bold text-warning">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              PDF, kesim tarihine kadarki açık harcama ve taksitlerin yerini alır. Ödenmiş geçmiş ve sonraki hareketler korunur.
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {/* ── Kompakt özet ── */}
              <div className="border-b border-line-strong p-4 space-y-2">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-page p-2.5">
                    <p className="font-bold text-ink-muted">Ekstre kesim</p>
                    <p className="mt-0.5 font-black text-ink">{formatShortDate(statementDate)}</p>
                  </div>
                  <div className="rounded-lg bg-page p-2.5">
                    <p className="font-bold text-ink-muted">Son ödeme</p>
                    <p className="mt-0.5 font-black text-ink">{formatShortDate(dueDate)}</p>
                  </div>
                </div>
                <div className="rounded-xl bg-page p-3 text-xs">
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="text-ink-muted">Ekstre borcu</span>
                    <span className="font-black text-ink">{formatAmount(statementTotal)}</span>
                  </div>
                  {balances && <>
                    <div className="mt-2 flex flex-wrap justify-between gap-1">
                      <span>Okunan hareketler (iadeler düşüldü)</span>
                      <b>{formatAmount(balances.net)}</b>
                    </div>
                    {([['Dönem hareketleri', balances.lines], ['Ekstre özeti', balances.header]] as const).map(([label, result]) => (
                      <p key={label} className={result.consistent ? 'mt-1 text-ink-muted' : 'mt-1 text-destructive'}>
                        {label} · {!result.checked ? 'Kontrol için veri eksik' : result.residualTL === 0 ? 'Tutarlar eşit' :
                          <>{result.consistent ? 'Yuvarlama farkı' : 'Fark'} {formatAmount(Math.abs(result.residualTL))}</>}
                      </p>
                    ))}
                  </>}
                </div>
                {unknownCard && <p className="text-warning">Kartın son dört hanesi doğrulanamadı. Seçili kartı kontrol et.</p>}
                {edits.length > 0 && <details className="text-xs">
                  <summary className="cursor-pointer py-2 font-bold">Taslak değişiklikleri ({edits.length})</summary>
                  <ol className="space-y-1">{edits.map((edit, index) =>
                    <li key={index} className="wrap-anywhere">{edit.title} · {edit.before} → {edit.after}</li>)}</ol>
                  <button type="button" disabled={importing} className="min-h-11 text-primary" onClick={() => {
                    setEdits(prev => prev.slice(0,-1))
                    setConfirmed(false)
                  }}>Son değişikliği geri al</button>
                </details>}
                {issueCount > 0 && <button type="button" className="min-h-11 font-bold text-primary" aria-pressed={onlyIssues}
                  onClick={() => setOnlyIssues(!onlyIssues)}>
                  {onlyIssues ? 'Tüm satırları göster' : `Kontrol gereken ${issueCount} satırı göster`}
                </button>}
              </div>

              {/* ── A1: İçe aktarılacak ekstre satırları (ANA AKSİYON) ── */}
              {importableCount > 0 && (
                <div className="border-b border-line-strong">
                  <div className="px-4 py-2">
                    <span className="text-xs font-bold text-ink">
                      {onlyIssues ? 'Kontrol edilecek satırlar' : `İçe aktarılacak ekstre satırları (${importableCount})`}
                    </span>
                  </div>

                  <div className="max-h-64 overflow-y-auto">
                    {importRows.map((item, index) => {
                      const check = checks[index]!
                      if (onlyIssues && !check.needsCheck) return null
                      const { transaction: tx, plannedPayment } = item
                      const knownPlan = tx.isInstallment && tx.installmentCount > 1
                      const isLastInstallment = knownPlan && tx.installmentNo === tx.installmentCount
                      const planCount = knownPlan
                        ? Math.max(1, tx.installmentCount - tx.installmentNo + 1)
                        : tx.installmentCount
                      return (
                        <div
                          key={item.selectionKey}
                          data-testid="statement-import-row"
                          className="flex w-full items-center gap-3 border-b border-line-strong px-4 py-2.5 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-ink">{tx.description}</p>
                            {plannedPayment ? (
                              <span className="mt-1 inline-flex rounded-md bg-info/10 px-2 py-0.5 text-[10px] font-black text-info">
                                Planlı ödeme
                              </span>
                            ) : null}
                            {plannedPayment ? (
                              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                                {formatShortDate(tx.date)} · {tx.category} · Plan: {plannedPayment.title} · vade {formatShortDate(plannedPayment.due_date)}
                              </p>
                            ) : (
                              <p className="text-[11px] text-ink-muted">
                                {formatShortDate(tx.date)} · {categories.get(item.sourceEventId) ?? tx.category}
                                {tx.isInstallment ? ` · ${
                                  isLastInstallment ? `${tx.installmentNo}/${tx.installmentCount} son taksit`
                                  : knownPlan ? `${tx.installmentNo}/${tx.installmentCount}. taksit, bu aydan sonra ${planCount - 1} taksit`
                                  : `${tx.installmentCount} taksit`
                                }` : ''}
                              </p>
                            )}
                            {check.category && !plannedPayment && categories.get(item.sourceEventId) === check.category &&
                              <p className="text-xs text-ink-muted">Kategori mevcut işlemden alındı.</p>}
                            {check.reason && <p className={check.needsCheck ? 'text-xs text-warning' : 'text-xs text-ink-muted'}>{check.reason}</p>}
                            {knownPlan && !isLastInstallment && <p className="text-xs">
                              {tx.remainingDebt == null ? 'Tahmini gelecek borç' : 'Bankada gelecek borç'} {formatAmount(tx.remainingDebt ?? check.future)}
                            </p>}
                            {!plannedPayment && <details>
                              <summary className="cursor-pointer py-1 text-xs text-primary">Kategori düzenle</summary>
                              <select className="max-w-full rounded bg-page p-1 text-xs" aria-label={tx.description + ' kategorisi'}
                                disabled={importing} value={categories.get(item.sourceEventId) ?? tx.category}
                                onChange={event => {
                                  const value = event.target.value
                                  const before = categories.get(item.sourceEventId) ?? tx.category
                                  setEdits(prev => [...prev, { id: item.sourceEventId, title: tx.description, before, after: value }])
                                  setConfirmed(false)
                                }}>
                                {[...new Set([tx.category, ...expenseCategories])].map(category => <option key={category}>{category}</option>)}
                              </select>
                            </details>}
                          </div>
                          <span className="max-w-[45%] wrap-anywhere text-right text-xs font-black text-ink">
                            {knownPlan && <span className="block text-[10px] text-ink-muted">Bu ekstre</span>}
                            {formatAmount(tx.amount)}
                          </span>
                        </div>
                      )
                    })}
                    {!onlyIssues && adjustments.map((item) => {
                      const { adjustment } = item
                      return (
                        <div
                          key={item.selectionKey}
                          data-testid="statement-import-adjustment-row"
                          className="flex w-full items-center gap-3 border-b border-line-strong px-4 py-2.5 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-ink">{adjustment.description}</p>
                            <span className="mt-1 inline-flex rounded-md bg-info/10 px-2 py-0.5 text-[10px] font-black text-info">
                              Ekstre alacağı/iade
                            </span>
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {formatShortDate(adjustment.date)} · {adjustment.category}
                            </p>
                          </div>
                          <span className="shrink-0 text-right text-xs font-black text-success">
                            -{formatAmount(adjustment.amount)}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                </div>
              )}

              {/* ── A3: Manuel kontrol ── */}
              {manualReview.length > 0 && (
                <div className="border-b border-line-strong">
                  <div className="px-4 py-2">
                    <span className="text-xs font-bold text-ink-muted">Manuel kontrol ({manualReview.length})</span>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Taksit bilgileri eksik veya tutarsız. Ekstredeki toplam adedi doğrula.
                    </p>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    {manualReview.map((row) => {
                      const tx = row.transaction
                      const added = manualAddedKeys.has(row.key)
                      return (
                        <div key={row.key} className="border-b border-line-strong px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-bold text-ink">{tx.description}</p>
                              <p className="text-[11px] text-ink-muted">
                                {formatShortDate(tx.date)} · {tx.category}
                                {tx.isInstallment
                                  ? ` · ${tx.installmentNo}${tx.installmentCount ? `/${tx.installmentCount}` : ''}. taksit`
                                  : ''}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-black text-ink">
                              {formatAmount(tx.amount)}
                              <span className="block text-[10px] font-bold text-ink-muted">/ay</span>
                            </span>
                          </div>
                          {added ? (
                            <p className="mt-2 flex items-center gap-1 text-[11px] font-bold text-success">
                              <CheckCircle2 size={12} /> {manualDrafts[row.key]} taksit doğrulandı
                              <button type="button" disabled={importing} className="ml-auto min-h-10 text-primary" onClick={() => {
                                setManualAddedKeys(prev => {
                                  const next = new Set(prev)
                                  next.delete(row.key)
                                  return next
                                })
                                setConfirmed(false)
                              }}>Düzelt</button>
                            </p>
                          ) : (
                            <div className="mt-2 flex items-center gap-2">
                              <label htmlFor={`installments-${row.key}`} className="text-[11px] text-ink-muted">Toplam taksit</label>
                              <input
                                type="number"
                                min={1}
                                inputMode="numeric"
                                id={`installments-${row.key}`}
                                aria-label={`${tx.description} toplam taksit sayısı`}
                                value={manualDrafts[row.key] ?? ''}
                                onChange={(e) => setManualDrafts((prev) => ({ ...prev, [row.key]: e.target.value }))}
                                placeholder={tx.installmentNo ? `≥${tx.installmentNo}` : '1'}
                                className="w-16 rounded-md border border-line-strong bg-page px-2 py-1 text-xs font-bold text-ink"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddManual(row)}
                                className="ml-auto flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-black text-primary-foreground disabled:opacity-55"
                              >
                                Doğrula
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {manualError && (
                    <p className="mx-4 my-2 flex items-center gap-2 rounded-lg bg-destructive/10 p-2.5 text-[11px] text-destructive">
                      <AlertCircle size={13} className="shrink-0" />
                      {manualError}
                    </p>
                  )}
                </div>
              )}

              {/* ── B2: Dönemdeki kayıtlar (katlanır referans) ── */}
              {periodExpenses.length > 0 && (
                <div className="border-b border-line-strong">
                  <button
                    type="button"
                    onClick={() => setShowAppExpenses((v) => !v)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-black/[.03] dark:hover:bg-white/[.04]"
                    aria-expanded={showAppExpenses}
                  >
                    <span className="text-xs font-bold text-ink-muted">
                      Dönemdeki kayıtlar ({periodExpenses.length})
                    </span>
                    <ChevronDown size={16} className={`shrink-0 text-ink-muted transition-transform ${showAppExpenses ? 'rotate-180' : ''}`} />
                  </button>
                  {showAppExpenses && <CardExpenseHistorySection expenses={periodExpenses} periodLabel={periodLabel} />}
                </div>
              )}

              {/* Hiç eksik yok */}
              {importableCount === 0 && manualReview.length === 0 && (
                <div className="p-6 text-center">
                  <CheckCircle2 size={32} className="mx-auto text-success" />
                  <p className="mt-2 text-sm font-bold text-ink">Aktarılabilecek satır bulunamadı</p>
                  <p className="mt-1 text-xs text-ink-muted">PDF içeriğini ve ekstre dönemini kontrol et.</p>
                </div>
              )}
            </div>

            {/* ── Sticky CTA bar ── */}
            {(importableCount > 0 || manualReview.length > 0) && (
              <div className="sticky bottom-0 z-10 border-t border-line-strong bg-raised p-4">
                {importError && <p role="alert" className="mb-2 text-xs text-destructive">{importError}</p>}
                {needsConfirmation && <label className="mb-2 flex min-h-10 items-center gap-2 text-xs">
                  <input type="checkbox" checked={confirmed} disabled={importing || unresolvedManualCount > 0} onChange={event => setConfirmed(event.target.checked)} />
                  Kartı ve satırları kontrol ettim. Tüm listeyi onaylıyorum.
                </label>}
                <button
                  type="button"
                  disabled={(needsConfirmation && !confirmed) || (importableCount === 0 && manualAddedKeys.size === 0) || unresolvedManualCount > 0 || importing}
                  onClick={() => void handleImport()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground disabled:opacity-55"
                >
                  {importing && <Loader2 size={15} className="animate-spin" />}
                  {importing
                    ? 'İçe aktarılıyor…'
                    : unresolvedManualCount > 0
                      ? `Önce ${unresolvedManualCount} taksiti doğrula`
                      : `${importableCount + manualAddedKeys.size} satırla yeniden kur`}
                </button>
              </div>
            )}

            {/* İçe aktarılacak bir şey yokken kapat butonu */}
            {importableCount === 0 && manualReview.length === 0 && (
              <div className="border-t border-line-strong p-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-primary py-3 text-sm font-black text-primary-foreground"
                >
                  Kapat
                </button>
              </div>
            )}
          </div>
        )}

        {/* Success step */}
        {step === 'success' && (
          <div className="p-6 text-center space-y-3">
            <CheckCircle2 size={40} className="mx-auto text-success" />
            <p className="text-base font-black text-ink">
              {importedCount} işlem içe aktarıldı
            </p>

            {statementTotal > 0 && (
              <p className="flex items-center justify-center gap-1.5 rounded-xl bg-success/10 p-3 text-sm font-bold text-success">
                <CheckCircle2 size={15} />
                Ekstre borcu banka toplamına ({formatAmount(statementTotal)}) ayarlandı
              </p>
            )}

            {importError && <p role="alert" className="text-sm text-warning">{importError} PDF’yi tekrar yükleme. Planlı ödemeleri kontrol et.</p>}
            <StatementSubscriptionDiscovery card={card} />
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
