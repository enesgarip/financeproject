import { ArrowRightLeft, Banknote, CalendarClock, ChevronRight, Clock, FileText, Heart, Landmark, List } from 'lucide-react'
import { Link } from 'react-router'
import { BankLogo } from '../components/finance/BankLogo'
import { HeroNumber } from '../components/serit'
import { Button } from '../components/ui/button'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import type { Card, CardInstallment, CardStatementArchive, CardStatementPayment } from '../types/database'
import { buildStatementPaidMap } from '../utils/cardStatementPayments'
import { buildUpcomingInstallmentPlans } from '../utils/cardInstallmentCalendar'
import { dateInputValue, formatDate } from '../utils/date'
import { diffTL, greaterThanTL, sumTL } from '../utils/money'
import { buildLimitGroupSummaries, getCreditCardDueDate, visibleOpenStatementAmount } from './CardsPage.helpers'
import type { CardPanel } from './CardsPage.hooks'

export function CardsSummary({ rows, installments, statements, statementPayments, installmentsLoading, installmentsError, statementsLoading, statementError, section, panel, onOpenPanel }: {
  rows: Card[]
  installments: CardInstallment[]
  statements: CardStatementArchive[]
  statementPayments: CardStatementPayment[]
  installmentsLoading: boolean
  installmentsError: string
  statementsLoading: boolean
  statementError: string
  section: 'kartlar' | 'hesaplar'
  panel: CardPanel
  onOpenPanel: (panel: CardPanel) => void
}) {
  const { formatAmount } = useBalancePrivacy()
  const creditCards = rows.filter((row) => row.card_type === 'kredi_karti')
  if (section === 'hesaplar') {
    const accounts = rows.filter((row) => row.card_type === 'banka_karti')
    const wallets = accounts.filter((row) => row.account_kind === 'cash')
    const bankBalance = sumTL(accounts.filter((row) => row.account_kind !== 'cash').map((row) => row.current_balance))
    const cashBalance = sumTL(wallets.map((row) => row.current_balance))
    const total = sumTL([bankBalance, cashBalance])
    const debt = sumTL(creditCards.map((row) => row.debt_amount))
    const balanceAfterDebt = diffTL(total, debt)
    return (
      <section className="overflow-hidden rounded-2xl border border-line-strong bg-raised" aria-label="Hesaplar ve nakit özeti">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line bg-primary/5 p-5 sm:p-6">
          <HeroNumber label="Hesap ve nakit toplamı" value={total} description="Banka ve nakit cüzdanlarındaki güncel bakiye." />
          {accounts.length > 1 ? (
            <Button asChild variant="outline">
              <Link to="/kartlar?section=hesaplar&task=transfer" state={{ usageSource: 'accounts' }}>
                <ArrowRightLeft aria-hidden="true" />
                Transfer kaydet
              </Link>
            </Button>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 divide-x divide-line">
          {[
            { label: 'Banka hesapları', count: accounts.length - wallets.length, amount: bankBalance, icon: Landmark },
            { label: 'Nakit cüzdanları', count: wallets.length, amount: cashBalance, icon: Banknote },
          ].map(({ label, count, amount, icon: Icon }) => (
            <div key={label} className="min-w-0 p-4 sm:px-6">
              <dt className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                <Icon className="hidden size-4 shrink-0 text-primary sm:block" aria-hidden="true" />
                {label} · {count}
              </dt>
              <dd className="serit-num mt-1.5 break-words text-base font-semibold">{formatAmount(amount)}</dd>
            </div>
          ))}
        </dl>
        <details className="group border-t border-line px-4 sm:px-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-ink-muted marker:hidden hover:text-primary [&::-webkit-details-marker]:hidden">
            Kart borcu sonrası bakiye
            <ChevronRight size={15} className="shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
          </summary>
          <p className={`serit-num font-semibold ${balanceAfterDebt < 0 ? 'text-destructive' : 'text-ink'}`}>{formatAmount(balanceAfterDebt)}</p>
          <p className="mb-4 mt-1 text-xs leading-relaxed text-ink-muted">Ekstre, dönem içi harcama, provizyon ve gelecek taksitler düşüldü. Bu ay harcanabilir tutar Özet ekranındadır.</p>
        </details>
      </section>
    )
  }
  const creditIds = new Set(creditCards.map((row) => row.id))
  const current = sumTL(creditCards.map((row) => row.current_period_spending))
  const future = sumTL(installments.filter((item) => creditIds.has(item.card_id) && item.status === 'scheduled').map((item) => item.amount))
  const paidMap = buildStatementPaidMap(statementPayments)
  const openStatement = sumTL(creditCards.map((row) => visibleOpenStatementAmount(row, statements, paidMap)))
  const provision = sumTL(creditCards.map((row) => row.provision_amount ?? 0))
  const metrics = [
    { id: 'ekstreler', label: 'Ödenecek ekstre', amount: openStatement, hint: 'Kısmi ödemeler düşülmüş kalan', status: statementError || (statementsLoading ? 'Ekstreler yükleniyor…' : ''), icon: FileText },
    { id: 'donem', label: 'Dönem içi toplam', amount: current, hint: 'Ekstresi henüz kesilmemiş', status: '', icon: List },
    { id: 'taksitler', label: 'Gelecek taksit toplamı', amount: future, hint: 'İleriki aylarda ödenecek', status: installmentsError || (installmentsLoading ? 'Taksitler yükleniyor…' : ''), icon: CalendarClock },
    { id: 'provizyon', label: 'Bekleyen provizyon', amount: provision, hint: 'Henüz kesinleşmemiş', status: '', icon: Clock },
  ] as const
  return (
    <section className="rounded-2xl border border-line-strong bg-raised" aria-label="Kredi kartları özeti">
      <nav className="grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-3 sm:p-4" aria-label="Kart dökümleri">
        {metrics.map(({ id, label, amount, hint, status, icon: Icon }) => {
          const featured = id === 'ekstreler'
          const active = panel === id
          return (
            <button key={id} type="button" onClick={() => onOpenPanel(id)} aria-expanded={active} aria-controls="kart-bilgi-dokumu"
              className={`interaction-press min-w-0 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${featured ? 'col-span-full sm:p-5' : ''} ${active ? 'border-primary bg-primary/10' : featured ? 'border-primary/15 bg-primary/5 hover:border-primary/40' : 'border-line bg-page hover:border-primary/40'}`}>
              <span className="flex items-start gap-2 text-sm font-semibold text-ink">
                <Icon size={16} className={`mt-0.5 shrink-0 text-primary ${featured ? '' : 'hidden min-[390px]:block'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">{label}</span>
                <ChevronRight size={17} className={`shrink-0 text-primary transition-transform motion-reduce:transition-none ${active ? 'rotate-90' : ''}`} aria-hidden="true" />
              </span>
              <span className={`serit-num mt-2 block break-words font-semibold leading-tight ${featured ? 'text-2xl tracking-tight sm:text-4xl' : 'text-base sm:text-lg'}`}>{status ? '—' : formatAmount(amount)}</span>
              <span className={`mt-1.5 block text-xs ${status ? 'text-warning' : 'text-ink-muted'}`}>{status || hint}</span>
              <span className={active ? 'mt-2 block text-xs font-semibold text-primary' : 'sr-only'}>{active ? 'Döküm açık · Kapat' : 'Dökümü aç'}</span>
            </button>
          )
        })}
      </nav>
    </section>
  )
}

export function CreditLimitSummary({ rows, onOpenCard }: { rows: Card[]; onOpenCard?: (card: Card) => void }) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const groups = buildLimitGroupSummaries(rows)
  const limit = sumTL(groups.map((group) => group.limit))
  const used = sumTL(groups.map((group) => group.debt))
  // Her grubun harcanabilir limitini ayrı topla: bir gruptaki aşım diğerini tüketmez.
  const available = sumTL(groups.map((group) => group.available))
  const missingLimits = groups.filter((group) => group.limit <= 0)
  const rate = limit > 0 && missingLimits.length === 0 ? used / limit * 100 : null
  const percent = rate === null ? '—' : hidden ? '••••' : `%${rate.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`
  const overLimit = groups.filter((group) => group.limit > 0 && greaterThanTL(group.debt, group.limit))
  return (
    <section className="rounded-2xl border border-line-strong bg-raised px-5 py-2 sm:px-6" aria-label="Toplam limit ve kullanım">
      <details className="group">
        <summary className="interaction-press min-h-11 cursor-pointer list-none py-3 marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          <span className="flex items-center justify-between gap-2 text-sm font-semibold text-primary">Limit özeti ve kart bazında döküm<ChevronRight size={16} className="transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" /></span>
          <span className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
            {[
              ['Toplam limit', formatAmount(limit)],
              ['Kullanılan limit', formatAmount(used)],
              ['Kullanılabilir limit', formatAmount(available)],
              ['Kullanım oranı', percent],
            ].map(([label, value]) => <span key={label} className="min-w-0"><span className="block text-xs text-ink-muted">{label}</span><span className="serit-num mt-1 block break-words text-lg font-semibold text-ink">{value}</span></span>)}
          </span>
          {!hidden && rate !== null ? <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true"><span className="block h-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} /></span> : null}
          <span className="mt-2 block text-xs leading-relaxed text-ink-muted">Ortak limitler bir kez sayılır; kullanım toplam kart yüküdür.</span>
          {limit === 0 ? <span className="mt-2 block text-xs text-warning">{groups.length ? 'Kart limiti tanımlı değil; kullanım oranı hesaplanamadı.' : 'Henüz kredi kartı yok.'}</span> : null}
          {limit > 0 && missingLimits.length > 0 ? <span className="mt-2 block text-xs text-warning">{missingLimits.length} kart veya grupta limit tanımlı değil; limit toplamı ve kalan limit yalnız bilinen limitleri kapsar.</span> : null}
          {overLimit.length > 0 ? <span className="mt-2 block text-xs font-semibold text-warning">{overLimit.length} kart veya ortak limit grubunda limit aşımı var. Ayrıntılar dökümde.</span> : null}
        </summary>
        <SharedLimitGroups rows={rows} onOpenCard={onOpenCard} />
      </details>
    </section>
  )
}

export function SharedLimitGroups({ rows, onOpenCard }: { rows: Card[]; onOpenCard?: (card: Card) => void }) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const groups = buildLimitGroupSummaries(rows)
  return (
    <section aria-label="Kart ve ortak limit dökümü" className="border-t border-line py-4">
      <h3 className="text-sm font-semibold">Kart ve ortak limit dökümü</h3>
      <p className="mt-2 text-xs text-ink-muted">Kullanım aylık harcama değildir; ekstre, dönem içi, provizyon ve gelecek taksitler dahildir. Uygulamadaki kayıtlardan hesaplanır.</p>
      <p className="mt-2 text-xs text-ink-muted">Aynı gruptaki kartların limiti bir kez sayılır. Grup oluşturmak veya değiştirmek için kartı düzenleyip “Ortak limit grubu” alanını doldur.</p>
      {groups.length ? <div className="mt-3 divide-y divide-line">{groups.map((group) => (
        <details key={group.key} className="py-3">
          <summary className="min-h-11 cursor-pointer break-words py-2 text-sm font-semibold">{group.label} · {group.cards.length} kart</summary>
          <dl className="grid grid-cols-2 gap-3 py-3 text-sm sm:grid-cols-4">
            <div className="min-w-0"><dt className="text-xs text-ink-muted">{group.cards.some((card) => card.limit_group_name?.trim()) ? 'Ortak limit' : 'Kart limiti'}</dt><dd className="serit-num mt-1 break-words font-semibold">{formatAmount(group.limit)}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-muted">Kullanılan limit</dt><dd className="serit-num mt-1 break-words font-semibold">{formatAmount(group.debt)}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-muted">Kalan limit</dt><dd className="serit-num mt-1 break-words font-semibold">{formatAmount(group.available)}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-ink-muted">Kullanım oranı</dt><dd className="serit-num mt-1 break-words font-semibold">{group.limit > 0 ? hidden ? '••••' : `%${(group.debt / group.limit * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}` : '—'}</dd></div>
          </dl>
          {group.limit > 0 && greaterThanTL(group.debt, group.limit) ? <p className="mb-2 text-xs text-warning">Limit aşımı: {formatAmount(diffTL(group.debt, group.limit))}</p> : null}
          {group.limit <= 0 ? <p className="mb-2 text-xs text-warning">Limit tanımlı değil; kullanım oranı hesaplanamadı.</p> : null}
          <ul>{group.cards.map((card) => <li key={card.id}><button type="button" disabled={!onOpenCard} onClick={() => onOpenCard?.(card)} className="flex min-h-11 w-full items-center justify-between gap-3 border-t border-line py-3 text-left text-sm text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="min-w-0 break-words">{card.card_name}{card.holder_name ? ` · ${card.holder_name}` : ''}</span><ChevronRight size={16} className="shrink-0" aria-hidden="true" /></button></li>)}</ul>
        </details>
      ))}</div> : <p className="mt-3 text-sm text-ink-muted">Henüz kredi kartı yok.</p>}
    </section>
  )
}

export function AccountListRow({ card, onOpen, statements, statementPayments, statementsKnown, actionLabel }: { actionLabel?: string; card: Card; onOpen: (card: Card) => void; statements: CardStatementArchive[]; statementPayments: CardStatementPayment[]; statementsKnown: boolean }) {
  const { formatAmount } = useBalancePrivacy()
  const credit = card.card_type === 'kredi_karti'
  const paidMap = buildStatementPaidMap(statementPayments)
  const openAmount = credit ? visibleOpenStatementAmount(card, statements, paidMap) : 0
  const due = credit && openAmount > 0 ? getCreditCardDueDate(card, statements, new Date(), paidMap) : null
  const value = credit ? openAmount > 0 ? openAmount : card.current_period_spending : card.current_balance
  return (
    <button type="button" onClick={() => onOpen(card)} className="group flex h-full w-full min-w-0 flex-col rounded-2xl border border-line-strong bg-raised p-4 text-left transition-colors interaction-press hover:border-primary/50 hover:bg-primary/3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:p-5"
      aria-label={actionLabel ?? `${card.card_name} ${credit ? 'kart' : 'hesap'} ayrıntıları`}>
      <span className="flex w-full min-w-0 items-start gap-3">
        {card.account_kind === 'cash' ? <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Banknote size={18} aria-hidden="true" /></span> : <BankLogo bankName={card.bank_name} size="sm" />}
        <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm font-semibold"><span className="min-w-0 break-words">{card.card_name}</span>{card.is_favorite ? <Heart size={12} fill="currentColor" className="shrink-0 text-primary" aria-label="Favori" /> : null}</span><span className="mt-1 block break-words text-xs text-ink-muted">{card.account_kind === 'cash' ? 'Nakit cüzdanı' : card.bank_name}{card.holder_name ? ` · ${card.holder_name}` : ''}</span></span>
        <ChevronRight size={17} aria-hidden="true" className="mt-1 shrink-0 text-ink-muted group-hover:text-primary" />
      </span>
      <span className="mt-5 block w-full min-w-0"><span className="block text-xs text-ink-muted">{credit ? !statementsKnown ? 'Ekstre doğrulanamadı' : openAmount > 0 ? 'Açık ekstre' : 'Dönem içi · açık ekstre yok' : 'Güncel bakiye'}</span><span className={`serit-num mt-1.5 block break-words text-2xl font-semibold tracking-tight ${!credit && card.current_balance < 0 ? 'text-destructive' : 'text-ink'}`}>{credit && !statementsKnown ? '—' : formatAmount(value)}</span></span>
      {credit && statementsKnown && due ? <span className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/8 px-3 py-2 text-xs"><span className="text-ink-muted">Son ödeme tarihi</span><span className="font-semibold text-primary">{formatDate(dateInputValue(due))}</span></span> : null}
      {credit ? <span className="mt-4 grid w-full grid-cols-2 gap-3 border-t border-line pt-3 text-xs"><span className="min-w-0"><span className="block text-ink-muted">Toplam kart yükü</span><span className="serit-num mt-1 block break-words font-semibold">{formatAmount(card.debt_amount)}</span></span><span className="min-w-0"><span className="block text-ink-muted">Provizyon</span><span className="serit-num mt-1 block break-words font-semibold">{formatAmount(card.provision_amount ?? 0)}</span></span></span> : actionLabel ? <span className="mt-3 text-xs font-semibold text-primary">Kaynak hesap olarak seç</span> : null}
    </button>
  )
}

export function UpcomingInstallmentPlans({ installments, cards, loading }: { installments: CardInstallment[]; cards: Card[]; loading: boolean }) {
  const { formatAmount } = useBalancePrivacy()
  const plans = buildUpcomingInstallmentPlans(installments)
  const cardsById = new Map(cards.map((card) => [card.id, card]))
  return (
    <section aria-label="Gelecek taksitlerin alışveriş dökümü">
      <h3 className="text-sm font-semibold">Hangi alışverişler var?</h3>
      {loading ? <p role="status" className="py-4 text-sm text-ink-muted">Taksitler yükleniyor…</p> : plans.length ? <div className="mt-2 divide-y divide-line">{plans.map((plan) => (
        <details key={plan.id} className="py-3">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
            <span className="min-w-0"><span className="block text-sm font-semibold">{plan.description}</span><span className="mt-1 block text-xs text-ink-muted">{cardsById.get(plan.cardId)?.card_name ?? 'Kart'} · {plan.items.length} gelecek taksit · {formatDate(plan.items[0].due_month)} – {formatDate(plan.items[plan.items.length - 1].due_month)}</span></span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{formatAmount(plan.total)}</span>
          </summary>
          <ul className="mt-2 space-y-2 border-l border-line pl-3 text-xs text-ink-muted">{plan.items.map((item) => <li key={item.id} className="flex justify-between gap-3"><span>{formatDate(item.due_month)} · {item.installment_no}/{item.installment_count}</span><span>{formatAmount(item.amount)}</span></li>)}</ul>
        </details>
      ))}</div> : <p className="py-4 text-sm text-ink-muted">Gelecek taksit bulunmuyor.</p>}
    </section>
  )
}

export function PeriodSpendingBreakdown({ cards }: { cards: Card[] }) {
  const { formatAmount } = useBalancePrivacy()
  const creditCards = cards.filter((card) => card.card_type === 'kredi_karti')
  return <section aria-label="Dönem içi borç kırılımı">
    <h3 className="text-sm font-semibold">Dönem içi borç kırılımı</h3>
    <dl className="mt-3 divide-y divide-line">{creditCards.map((card) => <div key={card.id} className="flex justify-between gap-3 py-3 text-sm"><dt>{card.card_name}{card.holder_name ? ` · ${card.holder_name}` : ''}</dt><dd className="shrink-0 font-semibold tabular-nums">{formatAmount(card.current_period_spending)}</dd></div>)}</dl>
    <p className="mt-3 text-xs text-ink-muted">Provizyon ve gelecek taksitler dönem içi toplama dahil değildir. Aşağıdaki son 20 hareket listesi geçmiş ekstrelerdeki alışverişleri de içerebilir.</p>
  </section>
}
