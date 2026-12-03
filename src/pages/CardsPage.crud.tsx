import { ArrowDownRight, ArrowUpRight, ArrowRightLeft } from 'lucide-react'
import { Button } from '../components/ui/button'
import type { AccountKind, Card, InsertFor, UpdateFor } from '../types/database'
import { cardProvisionAmount, cardSplitTotal } from '../utils/financeSummary'
import { formatCurrency, parseNativeNumber } from '../utils/formatCurrency'
import { equalsTL } from '../utils/money'
import {
  bankHueStyle,
  accountTypeLabel,
  cardGroupLabel,
  cardTypeLabel,
  optionalDay,
} from './CardsPage.helpers'

type CardPayload = InsertFor<'cards'> | UpdateFor<'cards'>

type CardRowsHelper = {
  reload: () => Promise<void>
  rows: Card[]
}

type OpenAccountTransaction = (card: Card, reload: () => Promise<void>, cards: Card[], type?: 'in' | 'out' | 'transfer') => void

export function getCardInitialValues(row?: Card) {
  const entryType = row?.card_type === 'banka_karti' && row.account_kind === 'cash'
    ? 'cash'
    : row?.card_type ?? 'kredi_karti'

  return {
    bank_name: row?.bank_name ?? '',
    card_name: row?.card_name ?? '',
    entry_type: entryType,
    holder_name: row?.holder_name ?? '',
    account_number: row?.account_number ?? '',
    iban: row?.iban ?? '',
    limit_group_name: row?.limit_group_name ?? '',
    current_balance: row?.current_balance ?? 0,
    credit_limit: row?.credit_limit ?? 0,
    statement_debt_amount: row?.statement_debt_amount ?? row?.debt_amount ?? 0,
    current_period_spending: row?.current_period_spending ?? 0,
    provision_amount: row?.provision_amount ?? 0,
    statement_day: row?.statement_day ?? '',
    due_day: row?.due_day ?? '',
    note: row?.note ?? '',
  }
}

export function mapCardForm(formData: FormData, userId: string, editing: Card | null = null): CardPayload {
  const entryType = String(formData.get('entry_type') ?? '')
  const cardType: Card['card_type'] = entryType === 'kredi_karti' ? 'kredi_karti' : 'banka_karti'
  const isCreditCard = cardType === 'kredi_karti'
  const accountKind: AccountKind = entryType === 'cash' ? 'cash' : 'bank'
  const isCash = !isCreditCard && accountKind === 'cash'
  const statementDebt = isCreditCard ? parseNativeNumber(formData.get('statement_debt_amount') || '0') : 0
  const currentPeriod = isCreditCard ? parseNativeNumber(formData.get('current_period_spending') || '0') : 0
  const provisionAmount = isCreditCard ? parseNativeNumber(formData.get('provision_amount') || '0') : 0
  const currentBalance = isCreditCard ? 0 : parseNativeNumber(formData.get('current_balance') || '0')
  const cardTypeChanged = Boolean(editing && editing.card_type !== cardType)
  const debtSplitChanged = !editing ||
    !equalsTL(statementDebt, editing.statement_debt_amount) ||
    !equalsTL(currentPeriod, editing.current_period_spending) ||
    !equalsTL(provisionAmount, editing.provision_amount)

  const base = {
    bank_name: isCash ? 'Nakit' : String(formData.get('bank_name') ?? '').trim(),
    card_name: String(formData.get('card_name') ?? ''),
    card_type: cardType,
    is_favorite: editing?.is_favorite ?? false,
    account_kind: accountKind,
    holder_name: isCreditCard ? String(formData.get('holder_name') ?? '').trim() || null : null,
    account_number: !isCreditCard && !isCash ? String(formData.get('account_number') ?? '').trim() || null : null,
    iban: !isCreditCard && !isCash ? String(formData.get('iban') ?? '').replace(/\s+/g, '').toUpperCase() || null : null,
    limit_group_name: isCreditCard ? String(formData.get('limit_group_name') ?? '').trim() || null : null,
    credit_limit: isCreditCard ? parseNativeNumber(formData.get('credit_limit') || '0') : 0,
    statement_day: isCreditCard ? optionalDay(formData.get('statement_day')) : null,
    due_day: isCreditCard ? optionalDay(formData.get('due_day')) : null,
    note: String(formData.get('note') ?? '') || null,
  }

  if (!editing) {
    return {
      user_id: userId,
      ...base,
      current_balance: currentBalance,
      debt_amount: isCreditCard ? cardSplitTotal(statementDebt, currentPeriod, provisionAmount) : 0,
      statement_debt_amount: statementDebt,
      current_period_spending: currentPeriod,
      provision_amount: provisionAmount,
    }
  }

  const payload: UpdateFor<'cards'> = { ...base }

  if (isCreditCard) {
    if (cardTypeChanged || debtSplitChanged) {
      payload.current_balance = 0
      payload.debt_amount = cardSplitTotal(statementDebt, currentPeriod, provisionAmount)
      payload.statement_debt_amount = statementDebt
      payload.current_period_spending = currentPeriod
      payload.provision_amount = provisionAmount
    }
  } else if (cardTypeChanged) {
    payload.current_balance = currentBalance
    payload.debt_amount = 0
    payload.statement_debt_amount = 0
    payload.current_period_spending = 0
    payload.provision_amount = 0
  } else if (!equalsTL(currentBalance, editing.current_balance)) {
    payload.current_balance = currentBalance
  }

  return payload
}

export function renderCardTitle(row: Card) {
  return row.card_name
}

export function renderCardSubtitle(row: Card) {
  return row.card_type === 'banka_karti' && row.account_kind === 'cash'
    ? accountTypeLabel(row)
    : `${row.bank_name} · ${cardTypeLabel(row.card_type)}`
}

export function renderCardDetails(row: Card) {
  if (row.card_type !== 'kredi_karti') {
    if (row.account_kind === 'cash') return [`Bakiye: ${formatCurrency(row.current_balance)}`]
    return [
      `Bakiye: ${formatCurrency(row.current_balance)}`,
      row.iban ? `IBAN: ${row.iban}` : 'IBAN: -',
      row.account_number ? `Hesap no: ${row.account_number}` : 'Hesap no: -',
    ]
  }

  return [
    row.holder_name ? `Kart sahibi: ${row.holder_name}` : 'Kart sahibi: -',
    row.limit_group_name ? `Ortak limit: ${row.limit_group_name}` : 'Ortak limit: -',
    `Limit: ${formatCurrency(row.credit_limit)}`,
    `Toplam borç: ${formatCurrency(row.debt_amount)}`,
    `Ekstre borcu: ${formatCurrency(row.statement_debt_amount)}`,
    `Dönem içi kesinleşen: ${formatCurrency(row.current_period_spending)}`,
    `Provizyon: ${formatCurrency(cardProvisionAmount(row))}`,
    `Ekstre: ${row.statement_day ? `Her ayın ${row.statement_day}. günü` : '-'}`,
    `Son ödeme: ${row.due_day ? `Her ayın ${row.due_day}. günü` : '-'}`,
  ]
}

export function getCardClassName() {
  return 'border-[hsl(var(--bank-hue)_52%_78%)] bg-[hsl(var(--bank-hue)_58%_98%)] dark:border-[hsl(var(--bank-hue)_42%_34%)] dark:bg-[hsl(var(--bank-hue)_38%_15%)]'
}

export function getDetailClassName() {
  return 'bg-[hsl(var(--bank-hue)_46%_96%)] dark:bg-[hsl(var(--bank-hue)_34%_20%)]'
}

export function getCardStyle(row: Card, rows: Card[]) {
  return bankHueStyle(row.bank_name, rows)
}

export function getDetailStyle(row: Card, rows: Card[]) {
  return bankHueStyle(row.bank_name, rows)
}

export function groupCard(row: Card) {
  return cardGroupLabel(row)
}

export function renderCardRowActions(row: Card, helpers: CardRowsHelper, openTransaction: OpenAccountTransaction) {
  if (row.card_type !== 'banka_karti') return null

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Hesap işlemleri">
      {([
        ['in', 'Para geldi', ArrowDownRight],
        ['out', 'Para gitti', ArrowUpRight],
        ['transfer', 'Hesaplarım arasında aktar', ArrowRightLeft],
      ] as const).map(([type, label, Icon]) => <Button key={type} type="button" variant="outline" size="lg"
        disabled={type === 'transfer' && !helpers.rows.some((card) => card.card_type === 'banka_karti' && card.id !== row.id)}
        onClick={() => openTransaction(row, helpers.reload, helpers.rows, type)}
        className={`min-h-12 h-auto min-w-0 whitespace-normal rounded-xl border-line-strong bg-raised px-3 py-3 text-xs hover:border-primary/40 hover:bg-raised ${type === 'transfer' ? 'col-span-2 sm:col-span-1' : ''}`}>
        <Icon aria-hidden="true" /><span>{label}</span>
      </Button>)}
    </div>
  )
}
