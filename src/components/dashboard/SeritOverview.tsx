/**
 * Özet ekranının Şerit dilindeki gövdesi (`2a` mobil, `4e` masaüstü iki kolon).
 *
 * Kural gereği burada kart YOK: ayrım çizgi ve zemin tonuyla yapılır. İzin verilen
 * tek yükseltilmiş blok ay şeridi (grafik) ve mobildeki "sıradaki üç vade" grubudur.
 *
 * Hesap yok — her sayı DashboardPage'den hazır gelir; burası yalnız sunum.
 */
import { useState, type ReactNode } from 'react'
import { CalendarDays, ChevronRight, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { MonthStrip } from '../../utils/dashboardMonthStrip'
import { monthStripTone } from '../../utils/dashboardMonthStrip'
import { groupDashboardInstallments, type DashboardUpcomingItem } from '../../utils/dashboardUpcoming'
import type { SafeToSpendResult } from '../../utils/safeToSpend'
import { daysUntil } from '../../utils/date'
import {
  DayBadge,
  HeroNumber,
  LineGroup,
  LineRow,
  ScreenHeader,
  SectionEyebrow,
  SERIT_TEXT,
  useSeritAmount,
  type SeritTone,
} from '../serit'
import { SeritBufferRow } from './SeritBufferRow'
import { SeritMonthStrip } from './SeritMonthStrip'

export type SeritLiquidAccount = { id: string; name: string; subtitle?: string; amount: number }

/**
 * Vade tipi → ton. `SeritMonthStrip`'in `TONE_MAP`'iyle AYNI olmak zorunda:
 * "Planlı" burada `neutral`, şeritte `info` idi — aynı kalem şeritte mavi
 * çubuk, tablonun yanında gri rozet oluyordu (denetim 2026-08-12 §6).
 */
const BADGE_TONE: Record<ReturnType<typeof monthStripTone>, SeritTone> = {
  statement: 'neutral',
  installment: 'neutral',
  planned: 'neutral',
  income: 'success',
}

/** "3g" / "12g" — vadeye kalan gün. Bugün ve geçmiş için ayrı kısaltma. */
function remainingLabel(item: DashboardUpcomingItem) {
  const days = daysUntil(new Date(item.sortTime))
  if (days === null) return '—'
  if (days < 0) return 'geçti'
  if (days === 0) return 'bugün'
  return `${days}g`
}

function remainingSentence(item: DashboardUpcomingItem) {
  const days = daysUntil(new Date(item.sortTime))
  if (days === null) return '—'
  if (days < 0) return 'gecikti'
  if (days === 0) return 'bugün'
  return `${days} gün`
}

/** `2026-08-13` → `13.08`; masaüstü tablosunun 56px'lik mono tarih sütunu. */
function shortDate(iso: string) {
  const [, month, day] = iso.slice(0, 10).split('-')
  return `${day}.${month}`
}

export function SeritOverview({
  monthLabel,
  today,
  daysInMonth,
  safeToSpend,
  pendingReceivables = 0,
  reservedKnown = true,
  calculationKnown = true,
  isOnboarding = false,
  buffer,
  onBufferChange,
  perDayAllowance,
  strip,
  upcoming,
  cardBuckets,
  netWorth,
  totalAssets,
  totalDebts,
  staleRatesLabel,
  totalCashAssets,
  cashFlowBreakdown,
  health,
  onPay,
  priorityContent,
}: {
  monthLabel: string
  today: Date
  daysInMonth: number
  safeToSpend: SafeToSpendResult
  /**
   * Harcanabilir tutara eklenmeyen, henüz tahsil edilmemiş kişisel alacak.
   */
  pendingReceivables?: number
  /** false = kasa rezervi doğrulanamadı; kahraman rakam rezervsiz (şişkin) olabilir (K16). */
  reservedKnown?: boolean
  calculationKnown?: boolean
  /**
   * Hiç finansal kayıt yok. Kahraman rakam bu durumda tamponun eksisi kadar
   * NEGATİF çıkıyordu ("−5.000 ₺ · günde 0 ₺") ve ilk açılışta var olmayan bir
   * borç gösteriyordu (denetim §10). Karar DashboardPage'de verilir; odak
   * paneli de AYNI bayrağı kullanır, yoksa hero "veri yok" derken alttaki kutu
   * eksi rakamı göstermeye devam ediyordu.
   */
  isOnboarding?: boolean
  buffer: number
  onBufferChange: (value: number) => void
  perDayAllowance: number
  strip: MonthStrip
  upcoming: DashboardUpcomingItem[]
  cardBuckets: { statement: number; current: number; provision: number; total: number; future: number }
  priorityContent?: ReactNode
  creditUsageRate: number
  totalCreditLimit: number
  netWorth: number
  totalAssets: number
  totalDebts: number
  /** Kur bayatsa yaş etiketi ("2 gün önce"); taze/bilinmiyorsa null. */
  staleRatesLabel: string | null
  liquidAccounts: SeritLiquidAccount[]
  totalCashAssets: number
  cashFlowBreakdown?: { expectedIncome: number; remainingOutflow: number; reserved: number }
  /** `total` = bulgu toplamı; `cleanChecks` = sorunsuz geçen kontrol sayısı. */
  health: { errors: number; warnings: number; total: number; checksRun: number; cleanChecks: number }
  onPay: (item: DashboardUpcomingItem) => void
}) {
  const [showAllUpcoming, setShowAllUpcoming] = useState(false)
  const groupedUpcoming = groupDashboardInstallments(upcoming)
  const visibleUpcoming = showAllUpcoming ? groupedUpcoming : groupedUpcoming.slice(0, 3)
  const format = useSeritAmount()
  const daysLeft = Math.max(1, daysInMonth - today.getDate())
  const perDay = format(perDayAllowance)
  const nextThree = showAllUpcoming ? upcoming : upcoming.slice(0, 3)
  return (
    <div className="lg:grid lg:grid-cols-[1.4fr_1fr] lg:items-start lg:gap-9">
      {/* ── Sol kolon: kahraman rakam, şerit, vadeler ── */}
      <div className="min-w-0">
        {/* Masaüstünde kabuk zaten sayfa başlığını taşıyor; ekran eyebrow'u yalnız mobilde. */}
        <div className="lg:hidden">
          <ScreenHeader eyebrow={monthLabel} context={`${today.getDate()} / ${daysInMonth} gün`} />
        </div>

        <div className="mt-4 lg:mt-0">
          {isOnboarding ? (
            <div>
              <p className="uppercase text-ink-faint" style={{ fontSize: 12, letterSpacing: '0.1em', lineHeight: '16px' }}>
                Ay sonuna kalan
              </p>
              <p className="mt-2 text-[22px] font-semibold leading-tight text-ink lg:text-[26px]">Hesaplamak için veri yok</p>
              <p className="mt-1.5 max-w-[320px] text-[13px] leading-[1.5] text-ink-muted">
                Bir banka hesabı, maaş ya da kart ekle; ay sonuna kalan tutar ilk kayıttan sonra hesaplanır.
              </p>
            </div>
          ) : (
            <HeroNumber
              label="Ay sonuna kalan"
              value={safeToSpend.amount}
              unavailable={!calculationKnown}
              tone={safeToSpend.negativeCause === 'obligations' ? 'danger' : 'ink'}
              description={
                !calculationKnown ? (
                  <>Kart kesim veya son ödeme günü eksik; harcanabilir tutar doğrulanamadı. <Link className="font-semibold underline" to="/kartlar?section=kartlar">Kart takvimini tamamla</Link>.</>
                ) : safeToSpend.negativeCause === 'obligations' ? (
                  'Bu ayın kalan yükümlülükleri eldeki parayı aşıyor.'
                ) : (
                  <>
                    {daysLeft} gün kaldı · günde{' '}
                    <span className="serit-num font-semibold" style={{ color: SERIT_TEXT.brand }}>
                      {perDay.amount} {perDay.unit}
                    </span>{' '}
                    kayıtlı planlardan arta kalıyor.
                    {pendingReceivables > 0 ? (
                      <>
                        {' '}Henüz tahsil edilmemiş{' '}
                        <span className="serit-num font-semibold">{format(pendingReceivables).amount} {format(pendingReceivables).unit}</span> alacak bu tutara dahil değil.
                      </>
                    ) : null}
                  </>
                )
              }
            />
          )}
        </div>

            {!reservedKnown ? (
              <p className="mt-1.5 text-xs font-semibold" style={{ color: SERIT_TEXT.warning }}>
                Kasa rezervi doğrulanamadı — bu rakam rezerv düşülmeden hesaplandı.
              </p>
            ) : null}

        <section className="mt-4 grid grid-cols-2 gap-x-4 border-y border-line" aria-label="Finans kısayolları">
          <Link to="/kartlar" className="min-h-16 min-w-0 py-3 focus-visible:outline-2 focus-visible:outline-primary"><span className="block text-xs text-ink-muted">Hesap ve nakit</span><span className="serit-num mt-1 block break-words text-base font-semibold">{format(totalCashAssets).amount} {format(totalCashAssets).unit}<ChevronRight size={14} className="ml-1 inline text-primary" aria-hidden="true" /></span></Link>
          <Link to="/kartlar?section=kartlar&panel=ekstreler" className="min-h-16 min-w-0 py-3 focus-visible:outline-2 focus-visible:outline-primary"><span className="block text-xs text-ink-muted">Ödenecek ekstre</span><span className="serit-num mt-1 block break-words text-base font-semibold">{format(cardBuckets.statement).amount} {format(cardBuckets.statement).unit}<ChevronRight size={14} className="ml-1 inline text-primary" aria-hidden="true" /></span></Link>
        </section>

        {/* Mobil: sıradaki üç vade, yükseltilmiş grup. */}
        <section className="mt-4 lg:hidden">
          <div className="mb-2 flex items-center justify-between gap-2"><SectionEyebrow className="flex items-center gap-2"><CalendarDays size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" />Yaklaşan ödemeler</SectionEyebrow><Link to="/odemeler" className="inline-flex min-h-11 items-center text-xs font-semibold text-primary">Tümü →</Link></div>
          {nextThree.length === 0 ? (
            <p className="text-[13px] text-ink-muted">Ayın kalanında planlı vade yok.</p>
          ) : (
            <LineGroup variant="raised">
              {nextThree.map((item) => (
                <LineRow
                  key={item.id}
                  lead={<DayBadge tone={(daysUntil(new Date(item.sortTime)) ?? 0) < 0 ? 'danger' : BADGE_TONE[monthStripTone(item.obligation.kind)]}>{remainingLabel(item)}</DayBadge>}
                  title={item.title}
                  subtitle={item.subtitle}
                  amount={item.amount}
                  amountOptions={{ signed: item.direction === 'inflow' }}
                  amountTone={item.direction === 'inflow' ? 'success' : 'ink'}
                  trailing={item.obligation.action ? <span className="mt-1 flex items-center justify-end gap-1 text-xs font-medium text-primary">{item.direction === 'inflow' ? 'Tahsilat kaydet' : 'Ödeme kaydet'}<ChevronRight size={14} aria-hidden="true" /></span> : undefined}
                  onClick={item.obligation.action ? () => onPay(item) : undefined}
                />
              ))}
            </LineGroup>
          )}
          {upcoming.length > 3 ? <button type="button" aria-expanded={showAllUpcoming} onClick={() => setShowAllUpcoming((value) => !value)} className="min-h-11 text-sm font-semibold text-primary">{showAllUpcoming ? 'Vadeleri daralt' : 'Tüm yaklaşanları göster'}</button> : null}
        </section>

        {/* Masaüstü: 30 günlük vade tablosu. */}
        <section className="mt-7 hidden lg:block">
          <SectionEyebrow>Vadeler · 30 gün</SectionEyebrow>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-muted">Önümüzdeki 30 günde planlı vade yok.</p>
          ) : (
            <table className="mt-1.5 w-full border-collapse">
              <tbody>
                {visibleUpcoming.map((item, index) => {
                  const money = format(item.amount, { signed: item.direction === 'inflow' })
                  const inflow = item.direction === 'inflow'
                  const overdue = (daysUntil(new Date(item.sortTime)) ?? 0) < 0
                  return (
                    <tr key={item.id} className={index === visibleUpcoming.length - 1 ? undefined : 'border-b border-line'}>
                      <td className="serit-num w-14 py-[13px] text-[12.5px] text-ink-faint">
                        {shortDate(item.obligation.date)}
                      </td>
                      <td className="py-[13px] text-[14.5px] font-semibold text-ink">
                        {item.children ? <details><summary className="cursor-pointer">{item.title}</summary><ul className="mt-2 space-y-2 text-xs font-normal">{item.children.map((child) => <li key={child.id}>{child.title} · {child.subtitle} · {format(child.amount).amount} {format(child.amount).unit}</li>)}</ul></details> : item.title}
                        <span className="block text-xs font-normal text-ink-muted">{item.subtitle}</span>
                      </td>
                      <td
                        className="py-[13px] text-[12.5px]"
                        style={{ color: overdue ? SERIT_TEXT.danger : SERIT_TEXT.neutral }}
                      >
                        {remainingSentence(item)}
                      </td>
                      <td
                        className="serit-num py-[13px] text-right text-[17px] font-semibold"
                        style={{ color: inflow ? SERIT_TEXT.success : SERIT_TEXT.ink }}
                      >
                        {money.amount} {money.unit}
                      </td>
                      {/* Ödeme aksiyonu yalnız mobilde vardı (LineRow onClick): masaüstünde
                          aynı vadeye tıklamak hiçbir şey yapmıyordu, kullanıcı ödemek için
                          ilgili sekmeye gitmek zorunda kalıyordu (denetim §6). */}
                      <td className="w-20 py-[13px] pl-3 text-right">
                        {item.obligation.action ? (
                          <button
                            type="button"
                            onClick={() => onPay(item)}
                            className="rounded-[8px] border border-line-strong px-2.5 py-1.5 text-[12px] font-semibold text-ink-muted transition-colors duration-[120ms] hover:bg-black/[.02] hover:text-ink dark:hover:bg-white/[.03]"
                          >
                            {inflow ? 'Tahsilat kaydet' : 'Ödeme kaydet'}
                            <span className="sr-only"> — {item.title}</span>
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {groupedUpcoming.length > 3 && <button type="button" aria-expanded={showAllUpcoming} onClick={() => setShowAllUpcoming((value) => !value)} className="mt-2 min-h-11 text-sm font-semibold text-primary">{showAllUpcoming ? 'Vadeleri daralt' : `${groupedUpcoming.length - 3} vade daha göster`}</button>}
        </section>

        {isOnboarding ? null : (
          <div className="mt-4">
            <SeritBufferRow buffer={buffer} onChange={onBufferChange} />
            {cashFlowBreakdown ? (
              <details className="mt-3 text-xs text-ink-muted">
                <summary className="min-h-11 cursor-pointer py-3 font-semibold text-ink">Nasıl hesaplandı?</summary>
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-t border-line py-3">
                  <dt>Güncel hesap ve nakit bakiyesi</dt><dd>{`${format(totalCashAssets).amount} ${format(totalCashAssets).unit}`}</dd>
                  <dt>Bu ay beklenen maaş</dt><dd>+ {`${format(cashFlowBreakdown.expectedIncome).amount} ${format(cashFlowBreakdown.expectedIncome).unit}`}</dd>
                  <dt>Kalan, gecikmiş ve vadesiz ödemeler</dt><dd>− {`${format(cashFlowBreakdown.remainingOutflow).amount} ${format(cashFlowBreakdown.remainingOutflow).unit}`}</dd>
                  <dt>Güvenlik tamponu</dt><dd>− {`${format(buffer).amount} ${format(buffer).unit}`}</dd>
                  <dt>Kasa için ayrılan</dt><dd>{reservedKnown ? `− ${format(cashFlowBreakdown.reserved).amount} ${format(cashFlowBreakdown.reserved).unit}` : 'Doğrulanamadı'}</dd>
                </dl>
                <p className="max-w-md leading-relaxed">Maaş, ayın ilk iş gününden itibaren güncel bakiyenin içinde kabul edilir ve tekrar eklenmez. Bu tarihten önce bu ayın beklenen gelirine dahildir. Gelecek ayın maaşı bu tutara eklenmez. Alacaklar, tahsilat kaydedilip hesap bakiyesine geçene kadar bu tutara dahil edilmez. Önceki aylardan ödenmemiş kayıtlar ve vadesiz kişisel borçlar da ayrılır; kayıtsız geçmiş aylık ödemeler üretilmez.</p>
              </details>
            ) : null}

          </div>
        )}

        {priorityContent}
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-ink-muted">Ayın vade dağılımı</summary>
          <SeritMonthStrip strip={strip} monthLabel={monthLabel} />
        </details>


      </div>

      {/* ── Sağ kolon: ikincil paneller, her biri 1px üst çizgiyle ayrılır ── */}
      {/* Sağ sütun sol sütundan çok daha kısa; yapışkan kalınca kaydırırken
          net değer / kart borcu görünür kalır ve alt boşluk hissi azalır (B14). */}
      <div className="mt-8 flex min-w-0 flex-col gap-6 lg:sticky lg:top-6 lg:mt-0 lg:gap-7">
        <SidePanel title="Net değer" first>
          <Link to="/analiz" className="block rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><SideNumber value={netWorth} /><span className="inline-flex min-h-11 items-center text-xs font-semibold text-primary">Net değer analizini aç →</span></Link>
          <p className="mt-1 text-[13px] text-ink-muted">
            <span className="serit-num text-ink">{format(totalAssets).amount}</span> varlık ·{' '}
            <span className="serit-num" style={{ color: SERIT_TEXT.danger }}>
              {format(totalDebts).amount}
            </span>{' '}
            borç
          </p>
          {/* Altın/döviz varlıkları bu rakamın içinde; kur bayatsa net değer de
              bayattır. Uyarı Varlıklar/Borçlar/Altın'daki RatesBanner'da vardı
              ama kahraman rakamın olduğu yerde yoktu (Faz D3). */}
          {staleRatesLabel ? (
            <p className="mt-1.5 text-[12.5px]" style={{ color: SERIT_TEXT.warning }}>
              Kur {staleRatesLabel} güncellendi — altın/döviz değerleri bayat olabilir.
            </p>
          ) : null}
        </SidePanel>

        <section className="border-t border-line pt-3" aria-label="Diğer finans bağlantıları">
          <Link to="/kartlar?section=kartlar" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Kart borç kırılımını aç →</Link>
          <Link to="/odemeler" className="flex min-h-11 items-center text-sm font-semibold text-primary">Ödeme takvimini aç →</Link>
        </section>

        {/* Renk yalnızca sinyal: temiz geçen kontrol kırmızı/sarı olmaz, jade tik alır. */}
        <div className="border-t border-line-strong pt-4">
          <Link
            to="/veri-sagligi"
            className="flex items-center gap-2.5 rounded-lg text-left transition-colors duration-[120ms] hover:bg-black/[.02] dark:hover:bg-white/[.03]"
          >
            {(() => {
              const tone: SeritTone = health.errors > 0 ? 'danger' : health.warnings > 0 ? 'warning' : 'brand'
              const Icon = tone === 'brand' ? ShieldCheck : ShieldAlert
              return <Icon size={16} className="shrink-0" style={{ color: SERIT_TEXT[tone] }} aria-hidden="true" />
            })()}
            {/* Bu satır `buildHealthCounts`'a bakar — tam denetimin (buildIssues)
                hafif ikizi ve daha az kontrol koşturur. O yüzden "her şey temiz"
                iddiasında bulunmuyor: sıfır bulguda bile sözü "hızlı kontrol"le
                sınırlıyor, kesin cevabı Veri Kontrolü ekranı veriyor. */}
            <p className="flex-1 text-[13px] text-ink-muted">
              Veri kontrolü —{' '}
              <span className="font-semibold text-ink">
                {health.total === 0
                  ? `hızlı kontrollerde sapma yok`
                  : `${health.warnings} uyarı, ${health.errors} hata`}
              </span>
              {health.checksRun > 0 ? ` · ${health.cleanChecks}/${health.checksRun} temiz` : null}
            </p>
            <span className="shrink-0 text-[13px] font-semibold" style={{ color: SERIT_TEXT.brand }}>
              Aç →
            </span>
          </Link>
        </div>
      </div>
    </div>
  )
}

function SidePanel({ title, first, children, className = '' }: { title: string; first?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <section className={`${first ? '' : 'border-t border-line-strong pt-[18px]'} ${className}`}>
      <SectionEyebrow>{title}</SectionEyebrow>
      {children}
    </section>
  )
}

/** Sağ kolonun ikincil rakamı — kahraman değil, 34px. */
function SideNumber({ value }: { value: number }) {
  const format = useSeritAmount()
  const money = format(value)
  return (
    <p className="serit-num mt-2 text-[34px] font-semibold text-ink" style={{ letterSpacing: '-0.03em' }}>
      {money.amount}
      <span className="text-base text-ink-faint"> {money.unit}</span>
    </p>
  )
}
