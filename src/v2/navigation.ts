import { cardRoutes } from '../utils/cardRoutes'
import { CalendarRange, ChartNoAxesCombined, House, ListFilter, Wallet } from 'lucide-react'

// Query metnini ölçüme taşımadan, yalnızca desteklenen çalışma alanlarını say.
export function workspaceUsage(page: string) {
  switch (page) {
    case 'bugun': return { kind: 'tab', subject: 'v2-today' } as const
    case 'hesaplar': return { kind: 'tab', subject: 'v2-accounts' } as const
    case 'plan': return { kind: 'tab', subject: 'v2-plan' } as const
    case 'portfoy': return { kind: 'tab', subject: 'v2-portfolio' } as const
    default: return null
  }
}

export const sections = [
  { key: 'bugun', name: 'Bugün', to: '/', icon: House },
  { key: 'hesaplar', name: 'Hesaplarım', to: '/?bolum=hesaplar', icon: Wallet },
  { key: 'hareketler', name: 'Hareketler', to: '/analiz/detay', icon: ListFilter },
  { key: 'plan', name: 'Planım', to: '/?bolum=plan', icon: CalendarRange },
  { key: 'portfoy', name: 'Portföyüm', to: '/?bolum=portfoy', icon: ChartNoAxesCombined },
]

export const directory: Record<string, [string, string][]> = {
  bugun: [
    ['Aylık özet', '/?overview=1'],
    ['Bildirimler', '/?bolum=bildirim'],
  ],
  hesaplar: [
    ['Banka hesapları', '/kartlar?section=hesaplar'],
    ['Kredi kartları', cardRoutes.credit],
    ['Provizyonlar', cardRoutes.provisions],
    ['Ekstreler', cardRoutes.statements],
    ['Taksitler', cardRoutes.installments],
    ['Krediler', '/borclar/krediler'],
    ['Kişisel borçlar ve alacaklar', '/borclar/kisiler'],
  ],
  hareketler: [
    ['İşlem takibi ve iadeler', '/kartlar?tracking=1'],
    ['Gider grupları', '/odemeler/baglamlar'],
    ['Geçmiş ve mutabakat', '/?odak=gecmis'],
    ['Analiz', '/analiz'],
    ['Dönem karşılaştırması', '/analiz#karsilastirma'],
    ['Kredi notum', '/analiz/detay#kredi-notu'],
    ['Raporlar ve araçlar', '/analiz/detay#raporlar'],
  ],
  plan: [
    ['Nakit akışı', '/?odak=nakit'],
    ['Faturalar ve abonelikler', '/odemeler'],
    ['Kayıtlı planlar', '/odemeler?view=plans'],
    ['Maaş ve gelir', '/varliklar/maas'],
    ['Bütçe ve hedefler', '/odemeler/hedefler'],
    ['Alışveriş listesi', '/odemeler/liste'],
    ['Alsam mı?', '/odemeler/alsam-mi'],
  ],
  portfoy: [
    ['Varlıklar', '/varliklar'],
    ['Altın', '/varliklar/altin'],
    ['Hisseler', '/varliklar/borsa'],
    ['Araçlarım', '/varliklar/araclar'],
    ['Enflasyon karşısında', '/analiz/detay#enflasyon'],
  ],
}

// Resolve the most specific matching destination, independent of query order.
const destinations = sections.flatMap(group => directory[group.key].map(([label,to]) => ({
  group, label, to, target: new URL(to, 'https://denge.invalid'),
}))).sort((a,b) => Number(Boolean(b.target.hash)) - Number(Boolean(a.target.hash))
  || b.target.searchParams.size - a.target.searchParams.size)

export function destination(pathname: string, search: string, hash: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(search)
  // Kart ekranının desteklediği eski adresler de aynı menü satırını seçer.
  if (path === '/kartlar') {
    const section = params.get('section')
    if (section === 'ekstreler' || section === 'islemler' || section === 'ozet') {
      params.set('section', 'kartlar')
      if (section === 'ekstreler' && !params.has('panel')) params.set('panel', 'ekstreler')
    }
    if (params.has('panel') && !params.has('view')) params.set('view', 'summary')
  }
  const match = (target: URL) => {
    if (target.pathname !== path || (target.hash && target.hash !== hash)) return false
    return Array.from(target.searchParams).every(([key,value]) =>
      params.get(key) === value)
  }
  const tool = path.startsWith('/veri-sagligi') || path === '/analiz/asistan'
  const entry = destinations.find(item=>match(item.target))
  const [home, accounts, activity, plan] = sections
  const isBills = path === '/' && params.get('odak') === 'faturalar'
  function resolveGroup() {
    if (tool) return undefined
    if (entry) return entry.group
    if (isBills) return plan
    if (path === '/kartlar') return accounts
    if (path === '/analiz/detay') return activity
    return sections.find(s => s.to.startsWith('/?bolum=') && s.key === params.get('bolum')) ?? home
  }
  const group = resolveGroup()
  const landing = !tool && !hash && !entry && !params.has('new') &&
    ((path === '/' && !params.has('odak')) || path === '/analiz/detay')
  function resolveLabel() {
    if (path === '/analiz' && hash==='#karsilastirma') return entry?.label
    if (path === '/analiz/detay' && !landing) {
      return params.has('new') ? 'Kredi notu' : entry?.label ?? 'Raporlar ve araçlar'
    }
    if (isBills) return 'Faturalar'
    if (path === '/') return entry?.label
    if (params.has('new') || params.has('task') || params.has('card') || params.get('panel') === 'manuel') return
    if (path === '/kartlar' || (path === '/odemeler' && params.get('view') === 'plans')) return entry?.label
  }
  return { group, landing, label: resolveLabel(), active: entry?.to ?? (landing ? group?.to : path) }
}
