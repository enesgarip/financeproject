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
export function sectionFor(path: string, params: URLSearchParams) {
  if (path === '/') return params.get('bolum') || 'bugun'
  if (path.startsWith('/kartlar') || path.startsWith('/borclar')) return 'hesaplar'
  if (path.startsWith('/varliklar')) return 'portfoy'
  if (path.startsWith('/odemeler')) return 'plan'
  if (path.startsWith('/analiz')) return 'hareketler'
  return ''
}
