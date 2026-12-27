import { AppMark } from '../components/AppMark'
import { foldSearchText } from '../utils/searchText'
import { ArrowLeft, Bell, ChartPie, ChevronRight, Eye, EyeOff, LogOut, Menu, Plus, Search, Settings2, ShieldCheck, Sparkles, X } from 'lucide-react'
import { ActionFeedback } from '../hooks/useActionFeedback'
import { useToast } from '../components/ui/toast'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router'
import { FeatureExplorerLauncher } from '../components/FeatureExplorerLauncher'
import { useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { useBodyScrollLock } from '../components/ui/use-body-scroll-lock'
import { useQuickActions } from '../components/QuickActions'
import { PullToRefresh } from '../components/PullToRefresh'
import { useAuth } from '../auth/useAuth'
import type { ThemePreference } from '../hooks/useTheme'
import { destination, directory, sections } from './navigation'
import { createTimelineMemory, TimelineMemory } from './timelineMemory'
import './v2.css'

const tools = [

  { name: 'Asistan', to: '/analiz/asistan', icon: Sparkles },
  { name: 'Veri kontrolü', to: '/veri-sagligi', icon: ShieldCheck },
  { name: 'Bakım', to: '/veri-sagligi/islemler', icon: Settings2 },
  { name: 'Kullanım istatistikleri', to: '/veri-sagligi/kullanim', icon: ChartPie },
]

export default function Shell({ status, title, preference, chooseTheme }: { status: ReactNode; title: string; preference: ThemePreference; chooseTheme: (theme: ThemePreference) => void }) {
  const { pathname, search, hash, key, state } = useLocation()
  const { group, landing, label, active } = destination(pathname, search, hash)
  const section = group?.key
  const heading = landing ? group?.name ?? title : label ?? title
  const parent = group ?? sections[0]
  const { toast } = useToast()
  const notify = useCallback((title: string, target?: 'activity') => {
    const action = target === 'activity'
      ? { label: 'Hareketleri gör', to: '/analiz/detay' }
      : { label: parent.name + ' bölümüne dön', to: parent.to }
    toast({ type: 'success', title, action, duration: 8000 })
  }, [parent, toast])
  const [memory] = useState(createTimelineMemory)
  const navigate = useNavigate()
  const returnToList = pathname==='/kartlar' && state?.fromTimeline && memory.read(state.fromTimeline)
  const menu = useRef<HTMLDialogElement>(null)
  const [menuKey, setMenuKey] = useState<string | null>(null)
  useBodyScrollLock(menuKey === key)
  const [term, setTerm] = useState('')
  const menuSearch = useRef<HTMLInputElement>(null)
  const singleResult = useRef<HTMLAnchorElement>(null)
  const query = foldSearchText(term)
  const results = query ? [
    ...sections.flatMap(({ key, name, to }) => [
      { name, to, section: 'Ana bölüm' },
      ...directory[key].map(([label, path]) => ({ name: label, to: path, section: name })),
    ]),
    ...tools.map(tool => ({ ...tool, section: 'Araçlar' })),
  ].filter(item => query.split(' ').every(word => foldSearchText(item.section + ' ' + item.name).includes(word))) : []
  function clearMenuSearch() {
    setTerm('')
    menuSearch.current?.focus()
  }
  const { toggle, tucked } = useQuickActions()
  const { signOut } = useAuth()
  const { hidden, toggleHidden } = useBalancePrivacy()
  const navigation = useNavigationType()
  useEffect(() => {
    document.title = heading + ' · Denge'
    menu.current?.close()
    // Bu adresler sayfa değiştirir. Gerçek bölüm hedeflerini FeatureSection kaydırır.
    if (navigation !== 'POP' && (!hash || hash === '#karsilastirma' || hash === '#raporlar' || hash === '#islem-takibi')) {
      window.scrollTo(0, 0)
    }
  }, [key, hash, navigation, heading])
  const links = sections.map(({ key, name, to, icon: Icon }) =>
    <Link key={key} to={to} aria-current={section === key ? (landing ? 'page' : 'location') : undefined}><Icon aria-hidden size={21}/>{name}</Link>)
  const utilities = tools.map(({ name, to, icon: Icon }) =>
    <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}><Icon aria-hidden size={19}/>{name}</Link>)
  return <div className="v2">
    <a className="sr-only focus:not-sr-only" href="#ana-icerik" onClick={event => {
      event.preventDefault()
      document.getElementById('ana-icerik')?.focus()
    }}>İçeriğe geç</a>
    <aside className="v-rail">
      <Link className="v-logo" to="/"><AppMark className="size-9"/>Denge</Link>
      <nav aria-label="Ana gezinme">{links}</nav>
      <nav aria-label="Araçlar">{utilities}</nav>
      <button className="v-add" onClick={toggle}><Plus size={19}/>İşlem ekle</button>
    </aside>
    <div className="v-body">
      <header className="v-top">
        {returnToList ? <button aria-label="Hareket listesine dön" onClick={()=>navigate(-1)}><ArrowLeft size={19}/></button>
          : !landing && <Link aria-label={parent.name + ' bölümüne dön'} to={parent.to}><ArrowLeft size={19}/></Link>}
        <div className="v-title">
          {!landing && <small>{group?.name ?? 'Araçlar'}</small>}
          <h1>{heading}</h1>
        </div>
        {section !== 'bugun' && section !== 'bildirim' && landing && <button className="v-create" aria-label="İşlem ekle" onClick={toggle}><Plus size={19}/></button>}
        <FeatureExplorerLauncher/>
        <button onClick={toggleHidden} aria-label={hidden ? 'Tutarları göster' : 'Tutarları gizle'}>{hidden ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
        {landing && <Link to="/?bolum=bildirim" aria-label="Bildirim merkezi"><Bell size={19}/></Link>}
        <button aria-label="Menü ve tercihler" aria-haspopup="dialog" onClick={() => {
          setMenuKey(key)
          menu.current?.showModal()
          menu.current?.scrollTo(0,0)
        }}><Menu size={20}/></button>
      </header>
      <main id="ana-icerik" tabIndex={-1}>
        <PullToRefresh>{status}<TimelineMemory.Provider value={memory}><ActionFeedback.Provider value={notify}><Outlet/></ActionFeedback.Provider></TimelineMemory.Provider></PullToRefresh>
      </main>
    </div>
    {!tucked && <nav aria-label="Mobil gezinme" className="v-dock">{links}</nav>}

    <dialog ref={menu} onClose={() => { setMenuKey(null); setTerm('') }} onCancel={event=>{
      if (term) { event.preventDefault(); clearMenuSearch() }
    }} className="v-menu" aria-label="Menü ve tercihler">
      <div className="v-menu-head">
      <div className="v-heading"><h2>Menü ve tercihler</h2><button aria-label="Menüyü kapat" onClick={() => menu.current?.close()}><X/></button></div>
      <div className="v-search">
        <Search size={18} aria-hidden/>
        <input ref={menuSearch} aria-label="Menüde ara" placeholder="Ekran ara" value={term}
          enterKeyHint="go" onChange={e=>{setTerm(e.target.value); menu.current?.scrollTo(0,0)}}
          onKeyDown={e=>{
            if (e.key==='Enter' && !e.nativeEvent.isComposing && results.length===1) {
              e.preventDefault()
              // Bağlantı ile aynı kaydedilmemiş form ve devam eden işlem koruması.
              if (!e.repeat) singleResult.current?.click()
            }
          }}/>
        {term && <button aria-label="Aramayı temizle" onClick={clearMenuSearch}><X size={16}/></button>}
      </div>
      </div>
      {query ? <nav aria-label="Menü sonuçları">
        <p role="status">{results.length ? results.length+' ekran' : 'Ekran bulunamadı. Başka bir ad dene.'}</p>
        {results.map(item=><Link key={item.to} ref={results.length === 1 ? singleResult : undefined} to={item.to} aria-current={active===item.to?'page':undefined}>
          <span><small>{item.section}</small>{item.name}</span><ChevronRight size={16} aria-hidden/>
        </Link>)}
      </nav> : <>
      <button onClick={() => { menu.current?.close(); toggle() }}><Plus size={19}/>İşlem ekle</button>
      <nav key={key} aria-label="Ekran dizini" className="v-directory">
        {sections.map(({ key:id, name, icon:Icon, to }) =>
          <details key={id} name="denge-pages" open={section===id}>
            <summary><Icon size={18}/>{name}<ChevronRight size={16}/></summary>
            {[[id==='hareketler' ? 'Tüm hareketler' : name+' özeti',to],...directory[id]].map(([text,path])=>
              <Link key={path} to={path} aria-current={path===active ? 'page' : undefined}>{text}</Link>)}
          </details>)}
      </nav>
      <h3>Araçlar</h3>
      <nav aria-label="Yardımcı araçlar">{utilities}</nav>
      <h3>Tercihler</h3>
      <label>Tema<select value={preference} onChange={e => chooseTheme(e.target.value as ThemePreference)}>
        <option value="system">Sistem</option><option value="light">Açık</option><option value="dark">Koyu</option>
      </select></label>
      <button onClick={() => void signOut()}><LogOut size={17}/>Çıkış yap</button>
      </>}
    </dialog>
  </div>
}
