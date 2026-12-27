import { useUsageView } from '../app/usageStatistics'
import { workspaceUsage } from './navigation'
import { cardRoutes } from '../utils/cardRoutes'
import { FlowAmount, type Flow } from './FlowAmount'
import { frequentCards } from '../utils/frequentCards'
import { useQuery } from '@tanstack/react-query'
import { fetchSmsOutcomes } from '../data/repositories/smsLogRepo'
import { smsHealth, smsWindow } from '../utils/automationHealth'
import { Agenda, Allocation, WalletCard } from './Insights'
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, Bell, CalendarDays, ChartPie, ChevronRight, CircleCheck, Coins, CreditCard, Landmark, ListChecks, Plus, ReceiptText, ShieldCheck, Target, TrendingUp, UsersRound, Wallet, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import type { Card, CardExpense, Asset, TransactionHistory } from '../types/database'
import type { DashboardUpcomingItem } from '../utils/dashboardUpcoming'
import type { FocusAction } from '../components/dashboard/DashboardInsights'
import type { CashFlowSummary, FinancialPositionSummary } from '../utils/financeSummary'
import { activityDay, buildActivityFeed } from '../utils/activityFeed'
import { addDays, dateInputValue, formatDate } from '../utils/date'
import { sumTL } from '../utils/money'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useAuth } from '../auth/useAuth'
import { TodayTools } from './TodayTools'
import { useTodayPreferences } from './useTodayPreferences'

type Props = {
  page: string
  summary: FinancialPositionSummary & { cashFlow: CashFlowSummary }
  cards: Card[]
  expenses: CardExpense[]
  assets: Asset[]
  history: TransactionHistory[]
  actions: FocusAction[]
  upcoming: DashboardUpcomingItem[]
  onPay: (obligation: DashboardUpcomingItem['obligation']) => void
  stale: boolean
  available: number | null
  daily: number
  onboarding: boolean
  today: string
  ratesAge: string | null
}

const ControlCenter = lazy(() => import('./ControlCenter'))

function Tile({ title, to, children }: { title: string; to?: string; children: ReactNode }) {
  return <section className="v-tile"><div className="v-heading"><h2>{title}</h2>
    {to && <Link to={to} aria-label={title + ' · tümü'}>Tümü <ChevronRight size={15}/></Link>}</div>{children}</section>
}

function Row({ icon: Icon, title, note, value, flow, estimated, to, recentId, onClick }: {
  icon: LucideIcon; title: string; note?: string; flow?: Flow; estimated?: boolean; value?: number | null; to?: string; recentId?: string; onClick?: () => void
}) {
  const { formatAmount, maskText } = useBalancePrivacy()
  const body = <>
    <span className="v-icon"><Icon size={18} aria-hidden/></span>
    <span className="v-label">{maskText(title)}{note && <small>{maskText(note)}</small>}</span>
    {value != null && (flow ? <FlowAmount value={value} flow={flow} estimated={estimated}/> : <strong>{formatAmount(value)}</strong>)}
    {(to || onClick) && <ChevronRight className="v-chevron" aria-hidden size={15}/>}
  </>
  if (to) return <Link className="v-row" to={to} state={recentId ? {recentId} : undefined}>{body}</Link>
  if (onClick) return <button type="button" className="v-row" onClick={onClick}>{body}</button>
  return <div className="v-row">{body}</div>
}

const transferPath = '/kartlar?section=hesaplar&task=transfer'

function SmsReviewRow() {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['sms-outcomes', user?.id], enabled: !!user,
    queryFn: () => fetchSmsOutcomes(smsWindow), refetchOnMount: 'always', retry: 1,
  })
  const health = smsHealth(query.data ?? [], query.dataUpdatedAt)
  if (query.isError) return <Row icon={Bell} title="SMS durumu alınamadı" note="Yeniden kontrol et" onClick={() => void query.refetch()}/>
  return <Row icon={ShieldCheck} title={health.title} note={query.isPending ? 'Kontrol ediliyor…' : health.note}
    to="/veri-sagligi/islemler#otomasyon"/>
}

function WalletRows({ children, unit }: { children: ReactNode[]; unit: string }) {
  const [expanded, setExpanded] = useState(false)
  const extra = children.length - 3
  return <>
    {children.slice(0, 3)}
    {extra > 0 && <>
      <button className="v-more-wallet" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        {expanded ? 'Listeyi daralt' : extra + ' ' + unit + ' daha göster'}
        <ChevronRight size={16} aria-hidden/>
      </button>
      {expanded && children.slice(3)}
    </>}
  </>
}

export default function Workspace({ page, summary: s, cards, expenses, assets, history, upcoming, actions, onPay, daily, available, stale, onboarding, today, ratesAge }: Props) {
  const { formatAmount, hidden } = useBalancePrivacy()
  const [selectedDate, setSelectedDate] = useState('')
  const date = selectedDate
  const [metric, setMetric] = useState(() => {
    try { return localStorage.getItem('denge.today.metric') ?? 'month' } catch { return 'month' }
  })
  const salary = upcoming.find(item=>item.kind==='salary')
  const accounts = cards.filter(c=>c.card_type==='banka_karti')
  const credit = page === 'hesaplar' ? frequentCards(cards, expenses, today) : []
  const bank = sumTL(accounts.map(c=>c.current_balance))
  const { user } = useAuth()
  useUsageView(workspaceUsage(page))
  const preferences = useTodayPreferences(user?.id)
  const total = (title: string, value: number | null, note: string, to: string) =>
    <Link className="v-hero" to={to}>
      <span>{title}<ArrowUpRight size={21} aria-hidden/></span>
      <strong>{value === null ? 'Takvimi tamamla' : formatAmount(value)}</strong>
      <small>{note}</small>
    </Link>
  const due = (all: boolean) => <Tile title={all ? 'Önümüzdeki 30 gün' : 'Yaklaşan hareketler'} to={all ? undefined : '/?bolum=plan'}>
    {!upcoming.length && <>
      <p>Önümüzdeki 30 gün için kayıtlı vade yok.</p>
      <Row icon={Plus} title="Ödeme planla" note="Fatura, kira veya abonelik" to="/odemeler?view=plans&new=1"/>
    </>}
    {all && upcoming.length>0 && <Agenda items={upcoming} today={today} date={date} select={setSelectedDate} cash={available===null ? null : s.totalCashAssets}/>}
    {upcoming.filter(item => !all || !date || item.obligation.date === date).slice(0, all ? undefined : 3).map(item =>
      <div key={item.id}>
        <Row icon={item.direction === 'inflow' ? ArrowDownLeft : CalendarDays} title={item.title}
          note={item.date + (item.obligation.action ? (item.direction === 'inflow' ? ' · Tahsil et' : ' · Öde') : ' · ' + item.subtitle)}
          value={item.amount} estimated={item.kind === 'payment' && item.obligation.isEstimate} flow={item.settlement === 'credit_card' ? 'card' : item.direction} onClick={item.obligation.action ? () => onPay(item.obligation) : undefined}/>
        {item.children && <details><summary>Kalemleri göster</summary>{item.children.map(child => <Row key={child.id} icon={ReceiptText} title={child.title} note={child.subtitle} value={child.amount} flow="card"/>)}</details>}
      </div>)}
  </Tile>
  const horizon = dateInputValue(addDays(new Date(today+'T00:00:00'),7))
  const week = upcoming.filter(row=>row.obligation.date<=horizon)
  const gap = stale || hidden || available===null ? undefined : [...new Set(week.map(row=>row.obligation.date))].sort().find(day=>
    sumTL([s.totalCashAssets,...week.filter(row=>row.obligation.date<=day).map(row=>row.direction==='inflow' ? row.cashImpactAmount : -row.cashImpactAmount)])<0)
  const visibleActions = gap ? actions.filter(a=>!['cash-gap','urgent-upcoming','all-clear'].includes(a.id)) : actions
  const reminders = (all: boolean) => <Tile title={all ? 'Kontrol listesi' : 'Bugünün odağı'} to={all ? undefined : '/?bolum=bildirim'}>
    {gap && <Row icon={Bell} title={formatDate(gap)+' için nakit açığı riski'} note="Planlanan giriş ve çıkışları kontrol et" to="/?bolum=plan"/>}
    {visibleActions.slice(0, all ? undefined : gap ? 1 : 2).map(action => <Row key={action.id} icon={action.icon === 'check' ? CircleCheck : Bell} title={action.title} note={all ? action.description : action.cta} to={action.to}/>)}
    {!gap && !actions.length && <p>Bekleyen öneri yok.</p>}
    {all && <>
      <SmsReviewRow/>
      <Row icon={CreditCard} title="Provizyonları incele" note="Eşleşmeler ve olası tekrarlar" to={cardRoutes.provisions}/>
      <Row icon={ListChecks} title="İşlem takibi ve iadeler" to="/kartlar?tracking=1"/>
      <Row icon={ShieldCheck} title="Veri kontrolü" to="/veri-sagligi"/>
      <Row icon={Bell} title="Bildirim ayarları" to="/veri-sagligi/islemler#bildirimler"/>
    </>}
  </Tile>
  if (page === 'bildirim') return user ? <Suspense fallback={<p>Kontrol merkezi açılıyor…</p>}><ControlCenter key={user.id} owner={user.id}>{reminders(true)}</ControlCenter></Suspense> : reminders(true)
  if (page === 'hesaplar') return <div className="v-grid">
    <div className="v-column">
      {total('Toplam nakit', s.totalCashAssets, 'Banka hesapları ve nakit varlıklar', '/kartlar?section=hesaplar')}
      <Tile title="Hesaplar" to="/kartlar?section=hesaplar">
        {!accounts.length && <p>Bakiyeni takip etmek için bir banka hesabı veya nakit cüzdan ekle.</p>}
        <WalletRows unit="hesap">{accounts.map(c => <Row key={c.id} icon={Landmark} title={c.card_name} note={c.bank_name} value={c.current_balance} to={'/kartlar?section=hesaplar&card=' + c.id}/>)}</WalletRows>
        <Row icon={Plus} title="Hesap ekle" to={cardRoutes.addAccount}/>
        {accounts.length>1 && <Row icon={ArrowRightLeft} title="Para aktar" to={transferPath}/>}
      </Tile>
    </div>
    <div className="v-column">
      <Tile title="Kredi kartları" to={cardRoutes.credit}>
        {!credit.length && <p>Kart eklediğinde borcunu, limitini ve ekstrelerini burada görebilirsin.</p>}
        <WalletRows unit="kart">{credit.map(c => <WalletCard key={c.id} card={c} cards={cards}/>)}</WalletRows>
        <Row icon={Plus} title="Kart ekle" to="/kartlar?section=kartlar&new=1"/>
        {!!credit.length && <Row icon={ReceiptText} title="Provizyonlar" value={s.totalCardProvision} to={cardRoutes.provisions}/>}
      </Tile>
      <Tile title="Borçlar ve alacaklar">
        <Row icon={Landmark} title="Kalan krediler" value={s.totalLoanDebt} to="/borclar/krediler"/>
        <Row icon={UsersRound} title="Kişisel borçlar" value={s.totalPersonalDebts} to="/borclar/kisiler"/>
        <Row icon={ArrowDownLeft} title="Alacaklar" value={s.totalReceivables} to="/borclar/kisiler"/>
      </Tile>
    </div>
  </div>
  if (page === 'plan') return <div className="v-grid">
    <div className="v-column">
      {total('Kalan ödemeler', s.cashFlow.remainingOutflow, s.cashFlow.monthLabel + ' · Önceki açık borçlar dahil', '/?odak=nakit')}
      {due(true)}
    </div>
    <div className="v-column">
      <Tile title="Ödeme düzenim">
        <Row icon={ReceiptText} title="Faturalar ve abonelikler" note="Vadeler ve eşleşmeler" to="/odemeler"/>
        <Row icon={CalendarDays} title="Kayıtlı planlar" to="/odemeler?view=plans"/>
        <Row icon={Wallet} title="Maaş ve gelir" to="/varliklar/maas"/>
      </Tile>
      <Tile title="Bütçe ve hedefler">
        <Row icon={ChartPie} title="Ay bütçesi" to="/odemeler/hedefler#ay-butcesi"/>
        <Row icon={Target} title="Birikim hedefleri" to="/odemeler/hedefler#birikim-hedefleri"/>
        <Row icon={Coins} title="Ayrılan para" to="/odemeler/hedefler#kasa"/>
        <Row icon={ListChecks} title="Alışveriş listesi" to="/odemeler/liste"/>
        <Row icon={Plus} title="Alsam mı?" to="/odemeler/alsam-mi"/>
      </Tile>
    </div>
  </div>
  if (page === 'portfoy') {
    const groups = [...new Set(assets.map(a => a.category))].map(name => ({
      name, value: sumTL(assets.filter(a => a.category === name).map(a => a.estimated_value_try)),
    })).sort((a,b) => b.value - a.value)
    return <div className="v-grid">
      <div className="v-column">
        {total('Toplam varlık', s.totalAssets, ratesAge ? 'Son kayıtlı kurlar · ' + ratesAge : 'Banka ve nakit dahil · Dağılıma git', '/varliklar')}
        <Allocation groups={[...groups,{name:'Banka hesapları',value:bank}]}/>
        {!assets.length && <Tile title="İlk varlığını ekle">
          <p>Altın, hisse veya diğer birikimlerini ekleyerek dağılımını takip edebilirsin.</p>
          <Row icon={Plus} title="Varlık ekle" to="/varliklar?view=records&new=1"/>
        </Tile>}
        {!!assets.length && <details className="v-fold"><summary>Varlık kayıtları</summary>
        <Tile title="Varlık kayıtları" to="/varliklar?view=records">
          {groups.map(({name, value}) => <div key={name}>
            <Row icon={name === 'Altın' ? Coins : ChartPie} title={name} value={value} to={'/varliklar?view=records&category='+encodeURIComponent(name)}/>
            {!hidden && value > 0 && s.totalAssets > 0 && <div className="v-meter" aria-hidden><i style={{width: Math.min(100, value / s.totalAssets * 100)+'%'}}/></div>}
          </div>)}
          <Row icon={Landmark} title="Banka hesapları" to="/kartlar?section=hesaplar" value={bank}/>
          <Row icon={Plus} title="Varlık ekle" to="/varliklar?view=records&new=1"/>
        </Tile></details>}
      </div>
      <div className="v-column">
        <Tile title="Portföy ayrıntıları">
          <Row icon={Coins} title="Altın" note="Birikim ve maliyet" to="/varliklar/altin"/>
          <Row icon={TrendingUp} title="Hisseler" note="Pozisyonlar ve dönem getirisi" to="/varliklar/borsa"/>
          <Row icon={Wallet} title="Araçlarım" to="/varliklar/araclar"/>
        </Tile>
        <Tile title="Finansal durum">
          <Row icon={ChartPie} title="Net değer" value={s.netWorth} to="/analiz"/>
          <Row icon={TrendingUp} title="Enflasyon karşısında" to="/analiz/detay#enflasyon"/>
        </Tile>
      </div>
    </div>
  }
  if (!stale && onboarding && !cards.length && !assets.length && !history.length) return <div className="v-grid">
    <Link to={cardRoutes.addAccount} className="v-hero">
      <span>Denge’ye hoş geldin</span><strong>İlk hesabını ekle</strong>
      <small>Bugünkü bakiyenle başla →</small>
    </Link>
    <Tile title="Planını oluştur">
      <Row icon={Wallet} title="Maaş ekle" note="Düzenli gelirini kaydet" to="/varliklar/maas?new=1"/>
      <Row icon={CalendarDays} title="Ödeme planla" note="Son ödeme günlerini takip et" to="/odemeler?view=plans&new=1"/>
      <Row icon={ChartPie} title="Birikimlerini ekle" to="/?bolum=portfoy"/>
    </Tile>
  </div>
  const recent = buildActivityFeed([], [], history, cards, 'transaction_history').slice(0, 4)
  return <div className="v-grid v-today">
    <div className="v-column">
      {stale ? total('Son bilinen nakit', s.totalCashAssets, 'Güncel tahmin için bağlantını kontrol et', '/?bolum=hesaplar')
        : onboarding ? <Link to={cardRoutes.addAccount} className="v-hero"><span>Denge’ye hoş geldin</span><strong>İlk hesabını ekle</strong><small>Günlük planın için bakiyeni kaydet →</small></Link>
        : metric==='day' && available!==null && available>=0
          ? total('Günlük harcama payı',daily,'Ay sonuna kalan '+formatAmount(available)+' · Hesabı incele','/?odak=nakit')
          : metric==='cash' ? total('Bugünkü nakit',s.totalCashAssets,'Hesaplar ve nakit varlıklar','/?bolum=hesaplar')
          : total(available !== null && available < 0 ? 'Ay sonu açığı' : 'Ay sonuna kalan', available === null ? null : Math.abs(available),
          available === null ? 'Kart kesim ve ödeme günlerini kontrol et' : available < 0 ? 'Nakit akışını incele' : 'Günlük pay ' + formatAmount(daily) + ' · ' + formatDate(today),
          available === null ? cardRoutes.credit : '/?odak=nakit')}
      {!onboarding && !stale && <div className="v-mode" role="group" aria-label="Ana gösterge">
        {[['month','Ay sonu'],['day','Günlük'],['cash','Nakit']].map(([id,label])=>
          <button key={id} aria-pressed={id===(metric==='day' && (available===null || available<0) ? 'month' : metric)}
            disabled={id==='day' && (available===null || available<0)}
            onClick={()=>{ setMetric(id); try { localStorage.setItem('denge.today.metric',id) } catch { /* Private browsing */ } }}>{label}</button>)}
      </div>}
      <TodayTools {...preferences}/>
      {salary && !upcoming.slice(0,3).includes(salary) && <Link className="v-salary" to="/?bolum=plan"><CalendarDays size={17}/>Sonraki maaş <b>{salary.date}</b><ChevronRight size={15}/></Link>}
      {due(false)}
      {preferences.value.recent && recent.length>0 && <Tile title="Son işlemler" to="/analiz/detay">
        {recent.map(item => <Row key={item.id} icon={item.direction === 'inflow' ? ArrowDownLeft : ReceiptText} title={item.title} note={formatDate(activityDay(item.timestamp))} value={item.amountTL} flow={item.direction} to="/analiz/detay" recentId={item.id}/>)}
      </Tile>}
    </div>
    <div className="v-column">
      {!stale && (gap || actions.some(a=>a.id!=='all-clear')) && reminders(false)}
      {preferences.value.summary && <Tile title="Genel durum" to="/analiz">
        <Row icon={Wallet} title="Nakit" value={s.totalCashAssets} to="/?bolum=hesaplar"/>
        <Row icon={CreditCard} title="Kart borcu" value={s.totalCreditCardDebt} to={cardRoutes.credit}/>
        <Row icon={ChartPie} title="Net değer" value={s.netWorth} note={ratesAge ?? undefined} to="/?bolum=portfoy"/>
      </Tile>}
      <details className="v-fold"><summary>Raporlar ve geçmiş</summary><div className="v-tile">
        <Row icon={TrendingUp} title="Dönem karşılaştırması" to="/analiz#karsilastirma"/>
        <Row icon={ReceiptText} title="Aylık harcamalar ve faturalar" to="/?overview=1"/>
        <Row icon={ChartPie} title="Harcama dağılımı" to="/analiz#kategori-analizi"/>
        <Row icon={CalendarDays} title="Aylık rapor" to="/analiz#aylik-rapor"/>
        <Row icon={ListChecks} title="Geçmiş ve mutabakat" to="/?odak=gecmis"/>
      </div></details>
    </div>
  </div>
}
