import { v2 } from '../../v2/enabled'
import { ConfirmDialog } from '../ui/confirm-dialog'
import { useMemo, useState, type ReactNode } from 'react'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import type { Card } from '../../types/database'
import { dateInputValue, formatDate } from '../../utils/date'
import { parseNumber } from '../../utils/formatCurrency'
import { diffTL, greaterThanTL } from '../../utils/money'
import { SimpleModal } from '../SimpleModal'
import { Alert } from '../ui/alert'
import { Button } from '../ui/button'
import { AccountSelector } from './AccountSelector'
import { MoneyInput } from './MoneyInput'

type AccountPaymentSubmit = {
  account: Card | null
  amount: number
  /** Gerçek ödeme günü (YYYY-MM-DD); `paidAtEditable` ise doldurulur (UX turu B9). */
  paidAt?: string
}

type AccountPaymentModalProps = {
  /**
   * Ödeme günü alanı gösterilsin mi. Planlı ödeme ve kredi taksiti için evet:
   * eskiden tarih "planlanan gün" olarak sabit gösteriliyor, erken/geç ödeme
   * gerçek günüyle kaydedilemiyordu.
   */
  pendingPaidAt?: string
  paidAtEditable?: boolean
  outsideAccountsValue?: string
  open: boolean
  title: string
  recordName?: string
  checkingSms?: boolean
  smsFailed?: boolean
  accounts: Card[]
  selectedAccountId: string
  onSelectedAccountChange: (value: string) => void
  amountValue: string
  onAmountValueChange: (value: string) => void
  onClose: () => void
  onSubmit: (payload: AccountPaymentSubmit) => Promise<void> | void
  amountLabel?: string
  accountLabel?: string
  submitLabel: string
  saving?: boolean
  /** Yanıtı kayıp işlemin donmuş alanlarıyla aynı kimliği doğrular. */
  confirming?: boolean
  externalError?: string
  amountEditable?: boolean
  amountActions?: ReactNode
  accountSelectionRequired?: boolean
  accountPreviewAmount?: (amount: number) => number
  emptyMessage?: string
  paymentMethodControl?: ReactNode
  recordedMovementControl?: ReactNode
  submitDisabled?: boolean
  info?: ReactNode
  extraControls?: ReactNode
  children?: ReactNode
  validate?: (payload: AccountPaymentSubmit) => string | null
  successAction?: boolean
}

function accountCanCover(account: Card, effectAmount: number) {
  if (effectAmount <= 0) return null

  if (account.card_type === 'banka_karti') {
    return !greaterThanTL(effectAmount, account.current_balance) ? null : 'Kaynak hesap bakiyesi yetersiz.'
  }

  const availableLimit = account.credit_limit > 0 ? diffTL(account.credit_limit, account.debt_amount) : null
  if (availableLimit !== null && greaterThanTL(effectAmount, availableLimit)) return 'Kredi kartı limiti yetersiz.'
  return null
}

export function AccountPaymentModal({
  open,
  title,
  accounts,
  selectedAccountId,
  onSelectedAccountChange,
  amountValue,
  onAmountValueChange,
  onClose,
  onSubmit,
  amountLabel = 'Tutar',
  accountLabel = 'Kaynak hesap',
  submitLabel,
  saving = false,
  confirming = false,
  externalError = '',
  amountEditable = true,
  amountActions,
  accountSelectionRequired = true,
  accountPreviewAmount,
  emptyMessage = 'Kullanılabilir banka hesabı yok.',
  info,
  extraControls,
  children,
  validate,
  successAction = false,
  pendingPaidAt,
  paidAtEditable = false,
  outsideAccountsValue,
  paymentMethodControl,
  recordedMovementControl,
  submitDisabled = false,
  recordName, checkingSms, smsFailed,
}: AccountPaymentModalProps) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const [reviewing, setReviewing] = useState(false)
  const [validationError, setValidationError] = useState('')
  const today = dateInputValue(new Date())
  const [paidAt, setPaidAt] = useState(today)
  const amount = useMemo(() => parseNumber(amountValue), [amountValue])
  const previewAmount = accountPreviewAmount?.(amount) ?? amount
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId)
  const outsideAccounts = Boolean(outsideAccountsValue && selectedAccountId === outsideAccountsValue)
  const displayedError = validationError || externalError

  function handleClose() {
    setValidationError('')
    onClose()
  }

  function handleSubmit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!event && !reviewing) return
    setReviewing(false)
    if (saving || submitDisabled) return
    setValidationError('')

    if (!navigator.onLine) {
      setValidationError('Çevrimdışısın. Bağlantı geldikten sonra aynı kaydı yeniden dene.')
      return
    }
    if (confirming) {
      void onSubmit({ account: selectedAccount ?? null, amount })
      return
    }

    if (amount <= 0) {
      setValidationError('Tutar 0’dan büyük olmalı.')
      return
    }

    if (accountSelectionRequired && !recordedMovementControl && !selectedAccount && !outsideAccounts) {
      setValidationError('Hesap seçmelisin.')
      return
    }

    const coverageError = accountSelectionRequired && selectedAccount && !recordedMovementControl ? accountCanCover(selectedAccount, previewAmount) : null
    if (coverageError) {
      setValidationError(coverageError)
      return
    }

    const paymentAccount = recordedMovementControl || !accountSelectionRequired ? null : selectedAccount ?? null
    const customError = validate?.({ account: paymentAccount, amount })
    if (customError) {
      setValidationError(customError)
      return
    }

    if (paidAtEditable) {
      if (!paidAt) {
        setValidationError('Ödeme gününü seç.')
        return
      }
      if (paidAt > today) {
        setValidationError('Ödeme günü gelecekte olamaz.')
        return
      }
    }

    if (v2 && event) {
      setReviewing(true)
      return
    }
    void onSubmit({ account: paymentAccount, amount, ...(paidAtEditable ? { paidAt } : {}) })
  }

  const affectsAccount = accountSelectionRequired && !outsideAccounts && selectedAccount && previewAmount !== 0
  const effect = !affectsAccount ? 'Hesap bakiyesi değişmeyecek'
    : selectedAccount.card_type === 'kredi_karti' ? 'Kart borcuna eklenecek'
    : previewAmount < 0 ? 'Hesaba eklenecek' : 'Hesaptan düşülecek'
  return (<>
    <SimpleModal busy={saving} title={title} open={open} onClose={handleClose}>
      <form data-payment-pending={confirming || undefined} onSubmit={handleSubmit} className="flex flex-col gap-4">
        {children ? (
          <div className="rounded-lg border border-line-strong bg-page p-3 text-sm text-ink-muted">
            {confirming ? <p className="mb-2 font-semibold">Alanlar ilk gönderdiğin kaydı gösteriyor; güncel sonuç henüz doğrulanmadı.</p> : null}
            {children}
          </div>
        ) : null}

        {recordedMovementControl ? null : <p className="text-xs leading-relaxed text-ink-muted">Bankada yaptığın ödeme veya tahsilatı buraya kaydet. Bu ekran bankadan para göndermez.</p>}

        <fieldset disabled={saving || confirming} className="flex min-w-0 flex-col gap-4">
        {paymentMethodControl}
        {recordedMovementControl}
        {paidAtEditable ? (
          <label className="block text-sm font-semibold text-ink">
            Ödeme günü
            <input
              type="date"
              value={confirming ? pendingPaidAt ?? '' : paidAt}
              max={today}
              onChange={(event) => {
                setValidationError('')
                setPaidAt(event.target.value)
              }}
              className="mt-1 min-h-11 w-full rounded-lg border border-line-strong bg-raised px-3 text-sm tabular-nums text-ink"
            />
            <span className="mt-1 block text-xs font-normal text-ink-muted">{confirming ? 'İlk gönderimdeki ödeme günü' : 'Bankadaki işlem gününü seç.'}</span>
          </label>
        ) : null}

        {amountEditable ? (
          <div className="space-y-2">
            <MoneyInput label={amountLabel} value={amountValue} onValueChange={onAmountValueChange} required />
            {amountActions}
          </div>
        ) : (
          <div className="rounded-lg border border-line-strong bg-raised px-3 py-2.5">
            <p className="finance-label">{amountLabel}</p>
            <p className="finance-value mt-1 text-base font-black tabular-nums text-ink">{formatAmount(amount)}</p>
          </div>
        )}

        {recordedMovementControl || !accountSelectionRequired ? null : <AccountSelector
          accounts={accounts}
          value={selectedAccountId}
          onChange={(value) => {
            setValidationError('')
            onSelectedAccountChange(value)
          }}
          amount={previewAmount}
          label={accountLabel}
          emptyMessage={emptyMessage}
          outsideAccountsValue={outsideAccountsValue}
        />}
        {extraControls}
        </fieldset>

        {info ? <Alert variant="success">{info}</Alert> : null}
        {smsFailed && <Alert variant="destructive">SMS geçmişi okunamadı. Aynı ödemenin hesaptan düşülmediğini kontrol et.</Alert>}
        {displayedError ? <Alert variant="destructive">{displayedError}</Alert> : null}

        <Button type="submit" disabled={saving || submitDisabled} variant={successAction ? 'success' : 'default'} size="xl" className="w-full">
          {saving ? (confirming ? 'Doğrulanıyor…' : 'Kaydediliyor…') : checkingSms ? 'SMS kayıtları kontrol ediliyor…' : v2 && !confirming ? 'Kontrol et' : submitLabel}
        </Button>
      </form>
    </SimpleModal>
    {v2 && <ConfirmDialog open={open && reviewing && !confirming}
      title="İşlemi kontrol et" description={maskText(recordName || title)}
      cancelLabel="Düzenle" confirmLabel={submitLabel} loading={saving}
      onCancel={()=>setReviewing(false)} onConfirm={()=>handleSubmit()}>
      <dl className="v-review">
        <div><dt>{amountLabel}</dt><dd>{formatAmount(amount)}</dd></div>
        {paidAtEditable && <div><dt>Ödeme günü</dt><dd>{formatDate(paidAt)}</dd></div>}
        <div><dt>{accountLabel}</dt><dd>{outsideAccounts ? 'Başka bir yerden ödendi' :
          accountSelectionRequired && selectedAccount ? maskText(selectedAccount.bank_name+' · '+selectedAccount.card_name) : 'Hesap hareketi yok'}</dd></div>
        <div><dt>Bakiyeye etkisi</dt><dd>{effect}</dd></div>
        {affectsAccount && selectedAccount && selectedAccount.card_type !== 'kredi_karti' &&
          <div><dt>Tahmini yeni bakiye</dt><dd>{formatAmount(diffTL(selectedAccount.current_balance, previewAmount))}</dd></div>}
      </dl>
      {smsFailed && <p className="text-sm text-destructive">SMS geçmişi doğrulanamadı. Önce hesap hareketlerini kontrol et.</p>}
      <p className="mt-3 text-xs text-ink-muted">Yalnızca kayıt oluşturulur. Bankadan para gönderilmez.</p>
    </ConfirmDialog>}
  </>)
}
