import { Link } from 'react-router'
import type { FinanceSnapshot } from '../../data/repositories/financeSnapshotRepo'
import type { ActivityTrackingContext } from '../../types/activityTracking'
import { useBalancePrivacy } from '../../hooks/useBalancePrivacy'
import { statementBreakdowns } from '../../utils/reliability'
import { formatDate } from '../../utils/date'

export function StatementDetails({ data }: { data: FinanceSnapshot }) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const reports = statementBreakdowns(data)
  const cards = new Map(data.cards.map(card => [card.id,card.card_name]))
  if (!reports.length) return <p>Ekstre kaydı yok.</p>
  return <div className="space-y-2 text-sm">
    <p>Fark, banka tutarından veya banka tutarı yoksa ekstre borcundan bağlı satırlar çıkarılarak hesaplanır. Devir, iade, ücret veya eksik geçmiş fark yaratabilir.</p>
    {reports.map(({statement:s,rows,total,gap,bankGap}) =>
      <details key={s.id} className="border-t border-line py-2">
        <summary className="cursor-pointer break-words">{maskText(cards.get(s.card_id) ?? 'Kart')} · {formatDate(s.statement_date)} · Fark {formatAmount(gap)}</summary>
        <p>Ekstre borcu {formatAmount(s.statement_debt_amount)} · Bağlı satırlar {formatAmount(total)}</p>
        <p>{bankGap == null ? 'Banka tutarı girilmemiş.' : 'Banka ile ekstre borcu farkı ' + formatAmount(bankGap)}</p>
        <ul>{rows.map(row => <li className="flex flex-wrap justify-between gap-2 py-1" key={row.id}>
          <span className="min-w-0 break-words">{maskText(row.description)} {row.part}</span><span>{formatAmount(row.amount)}</span>
        </li>)}</ul>
        <Link className="text-primary underline" to={'/kartlar?section=kartlar&panel=ekstreler&card='+encodeURIComponent(s.card_id)}>Ekstreye git</Link>
      </details>)}
  </div>
}

export function AutomationHistory({ data, context }: { data: FinanceSnapshot; context: ActivityTrackingContext }) {
  const { maskText } = useBalancePrivacy()
  const labels = { sms:'SMS', statement_import:'Ekstre', movement_import:'Banka hareketi', payment_auto:'Otomatik ödeme', receipt_scan:'Fiş' }
  const rows = data.cardExpenses.flatMap(row => {
    if (!row.source || !(row.source in labels)) return []
    const source = labels[row.source as keyof typeof labels]
    const status = row.status === 'cancelled' ? 'İptal edildi' : row.status === 'provision' ? 'Provizyonda' : 'Kaydedildi'
    return [{id:row.id, at:row.created_at, source, status, text:row.description}]
  })
  for (const sms of context.sms_errors) rows.push({id:'sms:'+sms.id, at:sms.created_at, source:'SMS',
    status:'İşlenemedi', text:sms.error_message || 'Ayrıntı için SMS geçmişini aç.'})
  return <div className="text-sm">
    <p>Son 30 otomatik veya içe aktarılan kart kaydı ve SMS hatası</p>
    <ol>{rows.sort((a,b) => Date.parse(b.at)-Date.parse(a.at)).slice(0,30).map(row =>
      <li key={row.id} className="border-b border-line py-2">
        {new Date(row.at).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})} · {row.source} · {row.status}
        <p className="break-words">{maskText(row.text)}</p>
      </li>)}</ol>
    {!rows.length && <p>Kayıt bulunamadı.</p>}
    <Link className="text-primary underline" to="/veri-sagligi/islemler#otomasyon">SMS geçmişi ve hata ayrıntıları</Link>
  </div>
}
