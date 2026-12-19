import { CalendarRange, ChartNoAxesCombined, House, ListFilter, Wallet } from 'lucide-react'

// A tab can try the redesign without affecting other signed-in devices.
function enabled() {
  const opt = new URLSearchParams(window.location.search).get('v2')
  try {
    if (opt === '1' || opt === '0') sessionStorage.setItem('denge.interface', opt)
    return (sessionStorage.getItem('denge.interface') ?? import.meta.env.VITE_DENGE_V2) === '1'
  } catch { return opt === '1' || (opt !== '0' && import.meta.env.VITE_DENGE_V2 === '1') }
}
export const v2 = typeof window !== 'undefined' && enabled()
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
    ['Kredi kartları', '/kartlar?section=kartlar'],
    ['Provizyonlar', '/kartlar?section=kartlar&view=summary&panel=provizyon'],
    ['Ekstreler', '/kartlar?section=kartlar&view=summary&panel=ekstreler'],
    ['Taksitler', '/kartlar?section=kartlar&view=summary&panel=taksitler'],
    ['Krediler', '/borclar/krediler'],
    ['Kişisel borçlar ve alacaklar', '/borclar/kisiler'],
  ],
  hareketler: [
    ['İşlem takibi ve iadeler', '/kartlar?tracking=1'],
    ['Gider grupları', '/odemeler/baglamlar'],
    ['Geçmiş ve mutabakat', '/?odak=gecmis'],
    ['Analiz', '/analiz'],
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
  const path = pathname.replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(search)
  const match = (target: URL) => {
    if (target.pathname !== path || (target.hash && target.hash !== hash)) return false
    return Array.from(target.searchParams).every(([key,value]) =>
      params.get(key) === value || (key === 'view' && params.has('card') && target.searchParams.has('panel')))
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
