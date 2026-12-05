/**
 * Analiz ekranının kahraman rakamı — Şerit (`3c`): **net değer**, aylık delta,
 * 12 aylık trend ve bileşen kırılımı (varlık / borç / bekleyen tahsilat).
 *
 * Trend `net_worth_snapshots`'tan gelir (günlük fotoğraf, aylık agregasyon).
 * Snapshot yoksa çubuk çizilmez — uydurma seri üretmiyoruz.
 */
import type { NetWorthSnapshot } from '../types/database'
import { buildFinancialPosition, type FinanceSummaryInput } from '../utils/financeSummary'
import { aggregateNetWorthByMonth } from '../utils/netWorthSeries'
import { diffTL } from '../utils/money'
import { Delta, HeroNumber, LineGroup, LineRow } from '../components/serit'

const TREND_MONTHS = 12

export function AnalysisHero({
  data,
  snapshots,
  historyStatus = 'ready',
}: {
  data: FinanceSummaryInput
  snapshots: NetWorthSnapshot[]
  historyStatus?: 'ready' | 'loading' | 'error'
}) {
  const position = buildFinancialPosition(data)
  const monthly = aggregateNetWorthByMonth(snapshots).slice(-TREND_MONTHS)

  // Delta ölçüsü: bir önceki AY SONU fotoğrafı ile bugünkü hesaplanan net değer.
  // Son fotoğraf bugüne aitse onu değil bir öncekini alıyoruz, aksi halde fark
  // her zaman ~0 çıkardı.
  const previous = monthly.length >= 2 ? monthly[monthly.length - 2].net_worth : null
  const delta = previous === null ? null : diffTL(position.netWorth, previous)
  const deltaPct = previous !== null && previous !== 0 ? (delta! / Math.abs(previous)) * 100 : undefined

  return (
    <section aria-label="Net değer" className="min-w-0 rounded-2xl border border-line-strong bg-raised p-4 sm:p-5 lg:col-span-12 xl:col-span-5">
      <HeroNumber
        label="Net değer"
        value={position.netWorth}
      />
      <div className="mt-2">
        {historyStatus === 'loading'
          ? <p className="text-sm text-ink-muted">Geçmiş yükleniyor…</p>
          : historyStatus === 'error'
            ? <p className="text-sm text-ink-muted">Geçmiş yüklenemedi.</p>
            : delta === null
              ? <p className="text-sm text-ink-muted">Aylık karşılaştırma için yeterli geçmiş yok.</p>
              : <Delta value={delta} percent={deltaPct} suffix="geçen ay sonuna göre" />}
      </div>
      <div className="mt-4">
        <LineGroup>
          <LineRow title="Varlıklar" subtitle="Nakit, yatırım ve banka" amount={position.totalAssets} />
          <LineRow
            title="Borçlar"
            subtitle="Kart, kredi, kişisel ve planlı"
            amount={-position.totalDebts}
            amountTone="danger"
          />
          {position.totalReceivables > 0 ? (
            <LineRow
              title="Bekleyen tahsilat"
              subtitle="Henüz girmemiş alacak"
              amount={position.totalReceivables}
              amountOptions={{ signed: true }}
              amountTone="info"
            />
          ) : null}
        </LineGroup>
      </div>
    </section>
  )
}
