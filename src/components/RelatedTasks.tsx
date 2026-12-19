import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { knownPagePath, routeTitle } from './navigation'

type Task = [label: string, to: string]
const budget: Task = ['Bütçemi planla', '/odemeler/hedefler']
const calendar: Task = ['Yaklaşan vadeleri gör', '/odemeler']
const analysis: Task = ['Harcamaları kategoriye göre incele', '/analiz#kategori-analizi']
const portfolio: Task = ['Toplam birikimimi gör', '/varliklar']
const review: Task = ['Kayıtları kontrol et', '/veri-sagligi']
const history: Task = ['Hareketleri incele', '/analiz/detay']
const nextTasks: Record<string, Task[]> = {
  '/': [budget, analysis],
  '/odemeler': [budget, ['Kart borçlarını gör', '/kartlar?section=kartlar']],
  '/odemeler/hedefler': [analysis, ['Alışverişin etkisini hesapla', '/odemeler/alsam-mi']],
  '/odemeler/liste': [['Alışverişin etkisini hesapla', '/odemeler/alsam-mi'], budget],
  '/odemeler/alsam-mi': [['Alışveriş listemi aç', '/odemeler/liste'], budget],
  '/odemeler/baglamlar': [analysis, history],
  '/varliklar': [budget, ['Net değerimi incele', '/analiz']],
  '/varliklar/maas': [budget, calendar],
  '/varliklar/altin': [portfolio, budget],
  '/varliklar/borsa': [portfolio, history],
  '/varliklar/araclar': [['Gider gruplarını aç', '/odemeler/baglamlar'], analysis],
  '/borclar/kisiler': [calendar, history],
  '/borclar/krediler': [calendar, budget],
  '/analiz': [history, budget],
  '/analiz/detay': [['Ay kapanışını kontrol et', '/analiz#ay-kapanisi'], review],
  '/analiz/asistan': [analysis, budget],
  '/veri-sagligi': [history, ['Yedekleme seçeneklerini gör', '/veri-sagligi/islemler#yedek']],
  '/veri-sagligi/islemler': [review, ['Kullanımımı incele', '/veri-sagligi/kullanim']],
  '/veri-sagligi/kullanim': [review, ['Bildirimleri yönet', '/veri-sagligi/islemler#bildirimler']],
}

export function RelatedTasks({ pathname }: { pathname: string }) {
  const items = nextTasks[knownPagePath(pathname) ?? '']
  if (!items) return null
  return <nav aria-label="İlgili işlemler" className="mt-8 border-t border-line-strong pt-5">
    <h2 className="mb-3 font-display text-base font-bold">Buradan devam et</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([label, to]) => <Link key={to} to={to} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-raised p-4 text-sm font-semibold hover:border-primary hover:text-primary">
        <span><span className="mb-1 block text-xs font-medium text-ink-muted">{routeTitle(to.split(/[?#]/)[0])}</span>{label}</span>
        <ArrowUpRight size={18} aria-hidden="true" className="shrink-0 text-primary" />
      </Link>)}
    </div>
  </nav>
}
