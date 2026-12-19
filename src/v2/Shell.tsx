import { ArrowLeft, Bell, ChartPie, ChevronRight, Eye, EyeOff, LogOut, Menu, Plus, Settings2, ShieldCheck, Sparkles, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router'
import { FeatureExplorerLauncher } from '../components/FeatureExplorerLauncher'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useQuickActions } from '../components/QuickActions'
import { PullToRefresh } from '../components/PullToRefresh'
import { useAuth } from '../auth/useAuth'
import type { ThemePreference } from '../hooks/useTheme'
import { sectionFor, sections } from './navigation'
import './v2.css'

const tools = [
  { name: 'Analiz', to: '/analiz', icon: ChartPie },
  { name: 'Asistan', to: '/analiz/asistan', icon: Sparkles },
  { name: 'Veri kontrolü', to: '/veri-sagligi', icon: ShieldCheck },
  { name: 'Ayarlar', to: '/veri-sagligi/islemler', icon: Settings2 },
]

export default function Shell({ status, title, preference, chooseTheme }: { status: ReactNode; title: string; preference: ThemePreference; chooseTheme: (theme: ThemePreference) => void }) {
  const { pathname, search, hash, key } = useLocation()
  const params = new URLSearchParams(search)
  const section = sectionFor(pathname, params)
  const current = sections.find(item => item.key === section)
  const landing = !hash && ((pathname === '/' && !params.has('odak') && !params.has('overview')) || pathname === '/analiz/detay')
  const heading = section === 'bildirim' ? 'Bildirimler' : landing ? current?.name ?? 'Bugün' : title
  const menu = useRef<HTMLDialogElement>(null)
  const { toggle, tucked } = useQuickActions()
  const { signOut } = useAuth()
  const { hidden, toggleHidden } = useBalancePrivacy()
  const navigation = useNavigationType()
  useEffect(() => {
    document.title = heading + ' · Denge'
    menu.current?.close()
    if (!hash && navigation !== 'POP') window.scrollTo(0, 0)
  }, [key, hash, navigation, heading])
  const links = sections.map(({ key, name, to, icon: Icon }) =>
    <Link key={key} to={to} aria-current={section === key ? 'page' : undefined}><Icon aria-hidden size={21}/>{name}</Link>)
  const utilities = tools.map(({ name, to, icon: Icon }) =>
    <Link key={to} to={to}><Icon aria-hidden size={19}/>{name}</Link>)
  return <div className="v2">
    <a className="sr-only focus:not-sr-only" href="#ana-icerik">İçeriğe geç</a>
    <aside className="v-rail">
      <Link className="v-logo" to="/"><span>◒</span>Denge</Link>
      <nav aria-label="Ana gezinme">{links}</nav>
      <nav aria-label="Araçlar">{utilities}</nav>
      <button className="v-add" onClick={toggle}><Plus size={19}/>İşlem ekle</button>
    </aside>
    <div className="v-body">
      <header className="v-top">
        {!landing && current && <Link aria-label={current.name + ' bölümüne dön'} to={current.to}><ArrowLeft size={19}/></Link>}
        <h1>{heading}</h1>
        {section !== 'bugun' && section !== 'bildirim' && landing && <button className="v-create" aria-label="İşlem ekle" onClick={toggle}><Plus size={19}/></button>}
        <FeatureExplorerLauncher/>
        <button onClick={toggleHidden} aria-label={hidden ? 'Tutarları göster' : 'Tutarları gizle'}>{hidden ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
        <Link to="/?bolum=bildirim" aria-label="Bildirim merkezi"><Bell size={19}/></Link>
        <button aria-label="Menü ve tercihler" onClick={() => menu.current?.showModal()}><Menu size={20}/></button>
      </header>
      <main id="ana-icerik" tabIndex={-1}>
        <PullToRefresh>{status}<Outlet/></PullToRefresh>
      </main>
    </div>
    {!tucked && <nav aria-label="Mobil gezinme" className="v-dock">{links}</nav>}

    <dialog ref={menu} className="v-menu" aria-label="Menü ve tercihler">
      <div className="v-heading"><h2>Menü ve tercihler</h2><button aria-label="Menüyü kapat" onClick={() => menu.current?.close()}><X/></button></div>
      <button onClick={() => { menu.current?.close(); toggle() }}><Plus size={19}/>İşlem ekle</button>
      <nav onClick={() => menu.current?.close()}>{utilities}</nav>
      <label>Tema<select value={preference} onChange={e => chooseTheme(e.target.value as ThemePreference)}>
        <option value="system">Sistem</option><option value="light">Açık</option><option value="dark">Koyu</option>
      </select></label>
      <a href="/?v2=0">Klasik görünüme dön <ChevronRight size={16}/></a>
      <button onClick={() => void signOut()}><LogOut size={17}/>Çıkış yap</button>
    </dialog>
  </div>
}
