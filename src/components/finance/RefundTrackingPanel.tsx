import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import type { FinanceSnapshot } from '../../data/repositories/financeSnapshotRepo'
import type { ActivityTrackingContext } from '../../types/activityTracking'
import { cancelRefundTracking, matchTrackedRefund, trackExpenseRefund } from '../../data/repositories/activityTrackingRepo'
import type { Result } from '../../data/result'
import { expenseStory, refundCandidates, trackingToday } from '../../utils/activityTracking'
import { dateInputValue, addDays, formatDate } from '../../utils/date'
import { parseNumber } from '../../utils/formatCurrency'
import { greaterThanTL, roundTL } from '../../utils/money'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { Button } from '../ui/button'
import { Input, Select } from '../ui/input'
import { DeferredDetails } from '../ui/deferred-details'
import { MoneyInput } from './MoneyInput'

export function RefundTrackingPanel({ data, context, onChange }: { data: FinanceSnapshot; context: ActivityTrackingContext; onChange: () => Promise<unknown> }) {
  const [params] = useSearchParams()
  const [expenseId, setExpenseId] = useState(params.get('story') ?? '')
  const [amount, setAmount] = useState(() => String(data.cardExpenses.find(row => row.id === params.get('story'))?.amount ?? ''))
  const [expectedBy, setExpectedBy] = useState(() => dateInputValue(addDays(new Date(), 14)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const { formatAmount, maskText } = useBalancePrivacy()
  const expense = data.cardExpenses.find(row => row.id === expenseId)
  const story = expense ? expenseStory(expense, data) : []
  async function write(action: () => Promise<Result<void>>, success: string) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await action()
      if (!result.ok) throw new Error(result.error.message)
      await onChange()
      setMessage(success)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'İade takibi kaydedilemedi.') }
    finally { setBusy(false) }
  }
  function start(event: FormEvent) {
    event.preventDefault()
    const parsed = roundTL(parseNumber(amount))
    if (!expense || !greaterThanTL(parsed, 0) || greaterThanTL(parsed, expense.amount) || !expectedBy) { setError('Harcama tutarını aşmayan geçerli bir iade tutarı ve tarih gir.'); return }
    void write(() => trackExpenseRefund(expense.id, parsed, expectedBy), 'İade takibe alındı; hesap bakiyesi değişmedi.')
  }
  return <div data-navigation-busy={busy ? 'true' : undefined} className="space-y-3 border-t border-line pt-4">
    <h3 className="font-bold">İşlem hikâyesi ve iade takibi</h3>
    <p className="text-xs text-ink-muted">Bir hareket seçerek kaynağını ve ekstre bağlantısını incele. İade beklentisi harcanabilir tutara eklenmez.</p>
    <label className="block text-sm font-semibold">Kart hareketi<Select className="mt-1" value={expenseId} disabled={busy} onChange={event => {
      setExpenseId(event.target.value)
      const row = data.cardExpenses.find(entry => entry.id === event.target.value)
      setAmount(row ? String(row.amount) : '')
    }}><option value="">Hareket seç</option>{data.cardExpenses.toSorted((a, b) => b.spent_at.localeCompare(a.spent_at)).map(row => <option key={row.id} value={row.id}>{formatDate(row.spent_at.slice(0, 10))} · {maskText(row.description)} · {formatAmount(row.amount)}</option>)}</Select></label>
    {expense ? <ol className="list-inside list-decimal space-y-2 rounded-lg bg-page p-3 text-sm">{story.map((line, index) => <li key={index}>{line}</li>)}</ol> : null}
    {expense && !context.refunds.some(row => row.expense_id === expense.id) ? <form className="space-y-3 rounded-lg border border-line p-3" onSubmit={start}>
      <MoneyInput label="Beklenen iade tutarı" value={amount} onValueChange={setAmount} required />
      <label className="block text-sm font-semibold">Beklenen iade tarihi<Input className="mt-1" type="date" value={expectedBy} onChange={event => setExpectedBy(event.target.value)} required disabled={busy} /></label>
      <Button type="submit" size="sm" disabled={busy}>İadeyi takibe al</Button>
    </form> : null}
    <ul className="divide-y divide-line">{context.refunds.filter(row => row.status === 'waiting').map(refund => {
      const original = data.cardExpenses.find(row => row.id === refund.expense_id)
      const candidates = refundCandidates(refund, original, context)
      return <li key={refund.id} className="space-y-2 py-3 text-sm">
        <h4 className="font-semibold">{maskText(original?.description ?? 'Harcama')} · {formatAmount(refund.expected_amount)}</h4>
        <p className={refund.expected_by < trackingToday(new Date(context.read_at)) ? 'text-warning' : 'text-ink-muted'}>{formatDate(refund.expected_by)}{refund.expected_by < trackingToday(new Date(context.read_at)) ? ' · Beklenen tarih geçti' : ''}</p>
        <p className="text-xs text-ink-muted">Son 90 günde kaydedilen uyumlu hareketler önerilir. Benzer tutar iade kanıtı değildir; bankadan kontrol edip doğru hareketi onayla.</p>
        {!candidates.length ? <p className="text-xs">Bu okumada uyumlu hareket görülmedi.</p> : candidates.map(candidate => <div key={`${candidate.kind}:${candidate.id}`} className="space-y-1 rounded-lg bg-page p-2">
          <p>{maskText(data.cards.find(row => row.id === candidate.cardId)?.card_name ?? 'Hesap')} · {formatDate(candidate.date.slice(0, 10))}</p>
          <p className="break-words text-xs text-ink-muted">{maskText(candidate.note ?? 'Uyumlu tutarlı hareket')}</p>
          {candidate.warning ? <p className="text-xs text-warning">{candidate.warning}. İade olduğunu doğrula.</p> : null}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void write(() => matchTrackedRefund(refund.id, candidate.kind, candidate.id), 'İade mevcut harekete bağlandı; bakiye yeniden değiştirilmedi.')}>Bu hareketin iade olduğunu onayla</Button>
        </div>)}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void write(() => cancelRefundTracking(refund.id), 'İade beklentisi kapatıldı.')}>İade beklentisini kapat</Button>
      </li>
    })}</ul>
    {!context.refunds.some(row => row.status === 'waiting') ? <p className="text-sm text-ink-muted">Bekleyen iade takibi yok.</p> : null}
    <DeferredDetails summary="Kapanan iade takipleri" summaryClassName="cursor-pointer py-3 text-sm font-semibold"><ul className="space-y-2 text-sm">{context.refunds.filter(row => row.status !== 'waiting').map(row => <li key={row.id}>{maskText(data.cardExpenses.find(expense => expense.id === row.expense_id)?.description ?? 'Harcama')} · {formatAmount(row.expected_amount)} · {row.status === 'matched' ? 'Mevcut hareketle eşleştirildi' : 'Beklenti kapatıldı'}</li>)}</ul></DeferredDetails>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    {message ? <p role="status" className="text-sm text-success">{message}</p> : null}
  </div>
}
