import { v2 } from '../v2/enabled'
import { RelatedTasks } from './RelatedTasks'
import { ChevronDown, Eye, EyeOff, LogOut, MonitorSmartphone, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router'
import { useDailyNetWorthSnapshot } from '../app/useDailyNetWorthSnapshot'
import { useAuth } from '../auth/useAuth'
import { BalancePrivacyProvider, useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { usePushSubscriptionSync } from '../hooks/usePushSubscriptionSync'
import { useTheme, type ThemePreference } from '../hooks/useTheme'
import { cn } from '../lib/utils'
import { AppMark } from './AppMark'
import { BottomNav } from './BottomNav'
import { contentWidthClass, overflowNavItems, primaryNavItems, routeSubtitle, routeTitle, secondaryNavItems } from './navigation'
import { PullToRefresh } from './PullToRefresh'
import { QuickActionsButton, QuickActionsProvider } from './QuickActions'
import { useDialogA11y } from './ui/use-dialog-a11y'
import { useBodyScrollLock } from './ui/use-body-scroll-lock'
import { FinanceDataStatus } from './FinanceDataStatus'
import { FeatureExplorerLauncher } from './FeatureExplorerLauncher'
const V2Shell = lazy(() => import('../v2/Shell'))
const ExpenseOutbox = lazy(() => import('./ExpenseOutbox').then(module => ({ default: module.ExpenseOutbox })))
const PendingOperationsPanel = lazy(() => import('./finance/PendingOperationsPanel').then(module => ({ default: module.PendingOperationsPanel })))

export function Layout() {
  return (
    <BalancePrivacyProvider>
      <QuickActionsProvider>
        <LayoutInner />
      </QuickActionsProvider>
    </BalancePrivacyProvider>
  )
}

function LayoutInner() {
  const { pathname, search, hash, key } = useLocation()
  const navigationType = useNavigationType()
  const enteringExpense = pathname === '/kartlar' && new URLSearchParams(search).get('panel') === 'manuel'
  const title = enteringExpense ? 'Harcama ekle' : routeTitle(pathname)
  const subtitle = enteringExpense ? 'Hesap veya kart harcamasını kaydet' : routeSubtitle(pathname)
  useEffect(() => { if (!v2) document.title = `${title} · Denge` }, [title])
  const { signOut, user } = useAuth()
  // Günlük net değer fotoğrafı: hangi sayfayla açılırsa açılsın alınır.
  useDailyNetWorthSnapshot()
  // Ölmüş/silinmiş push aboneliğini sessizce onarır (ayar panelini beklemeden).
  usePushSubscriptionSync(user?.id)
  const contentWidth = contentWidthClass(pathname)
  const { preference, chooseTheme } = useTheme()
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const menuOpen = menuKey === key
  const { hidden: balancesHidden, toggleHidden: toggleBalancesHidden } = useBalancePrivacy()
  const closeMenu = useCallback(() => setMenuKey(null), [setMenuKey])
  // Diğer sayfalar Escape ile kapanır; odak alt bardaki tetikleyiciye döner.
  const menuRef = useDialogA11y<HTMLDivElement>(menuOpen, closeMenu)
  useBodyScrollLock(menuOpen)
  const previousPath = useRef(pathname)
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (navigationType === 'POP' || hash) return
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, navigationType])

  // Üretimde klasik menünün kodunu derleme sırasında çıkar.
  if (import.meta.env.PROD || v2) return <Suspense fallback={<p role="status">Denge açılıyor…</p>}>
    <V2Shell key={user?.id} preference={preference} chooseTheme={chooseTheme} title={title} status={<>
      <FinanceDataStatus />
      <Suspense fallback={null}><ExpenseOutbox /></Suspense>
      <Suspense fallback={null}><PendingOperationsPanel /></Suspense>
      {new URLSearchParams(search).get('returnTo') === '/analiz#ay-kapanisi' && <Link to="/analiz#ay-kapanisi">← Ay kapanış kontrolüne dön</Link>}
    </>} />
  </Suspense>

  return (
    <div className="min-h-dvh bg-page text-ink">
      <a href="#ana-icerik" className="fixed left-4 top-4 z-[60] -translate-y-[calc(100%+2rem)] rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground focus:translate-y-0">
        Ana içeriğe geç
      </a>
      <aside className="denge-rail fixed inset-y-0 left-0 z-30 hidden w-40 flex-col border-r border-line bg-raised md:flex lg:w-56">
        <div className="flex h-full flex-col overflow-y-auto px-3 py-5 lg:px-4 lg:py-6">
          <Link to="/" aria-label="Denge ana sayfa" className="mb-8 flex min-h-11 items-center gap-2.5 rounded-xl px-1.5 lg:px-2">
            <AppMark className="size-8 rounded-[9px] lg:size-9" />
            <span className="font-display text-xl font-extrabold tracking-[-0.045em]">Denge</span>
          </Link>

          <nav aria-label="Ana gezinme" className="flex flex-col gap-5">
            <div>
              <p className="mb-2 px-2 text-xs font-semibold text-ink-faint">Günlük işler</p>
              {primaryNavItems.map((item) => <RailLink key={item.to} item={item} />)}
            </div>
            <div className="border-t border-line pt-4">
              <p className="mb-2 px-2 text-xs font-semibold text-ink-faint">Borç ve alacak</p>
              {secondaryNavItems.filter(item => item.to.startsWith('/borclar/')).map((item) => <RailLink key={item.to} item={item} />)}
            </div>
            <div className="border-t border-line pt-4">
              <p className="mb-2 px-2 text-xs font-semibold text-ink-faint">İnceleme</p>
              {secondaryNavItems.filter(item => !item.to.startsWith('/borclar/')).map((item) => <RailLink key={item.to} item={item} />)}
            </div>
          </nav>

          <div className="mt-auto pt-6">
            <div className="space-y-1 border-t border-line pt-3">
              <ThemeControl preference={preference} onChange={chooseTheme} />
              <div className="flex items-center gap-2 border-t border-line pt-1">
                <span title={user?.email} className="flex-1 truncate pl-2 text-xs font-medium text-ink-muted">{user?.email}</span>
                <button type="button" onClick={() => void signOut()} aria-label="Çıkış yap" title="Çıkış yap" className="shell-tool">
                  <LogOut size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col md:pl-40 lg:pl-56">
        <header className="sticky top-0 z-20 border-b border-line bg-raised/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
          <div className={cn('mx-auto flex min-h-[66px] items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:min-h-[84px] lg:gap-4 lg:px-9 lg:py-4', contentWidth)}>
            <div className="min-w-0">
              <h1 className="break-words font-display text-[17px] font-extrabold leading-tight tracking-[-0.035em] sm:text-xl lg:text-[28px]">
                {title}
              </h1>
              {subtitle ? <p className="mt-1 hidden text-sm leading-snug text-ink-muted md:block">{subtitle}</p> : null}
            </div>

            <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
              <FeatureExplorerLauncher />
              <button
                type="button"
                onClick={toggleBalancesHidden}
                aria-pressed={balancesHidden}
                aria-label={balancesHidden ? 'Tutarları göster' : 'Tutarları gizle'}
                title={balancesHidden ? 'Tutarları göster' : 'Tutarları gizle'}
                className={cn('shell-tool', balancesHidden && 'bg-accent text-primary')}
              >
                {balancesHidden ? <EyeOff size={19} strokeWidth={1.8} aria-hidden="true" /> : <Eye size={19} strokeWidth={1.8} aria-hidden="true" />}
              </button>
              <QuickActionsButton />
            </div>
          </div>
        </header>

        <main
          id="ana-icerik"
          tabIndex={-1}
          className={cn(
            'mx-auto w-full min-w-0 flex-1 px-4 pt-4 focus:outline-none sm:px-6 lg:px-9 lg:pt-6',
            // Tek satırlık alt gezinme ve son kayıt için boşluk.
            'pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-14',
            contentWidth,
          )}
        >
          <PullToRefresh>
            <FinanceDataStatus />
            <Suspense fallback={null}><ExpenseOutbox /></Suspense>
            <Suspense fallback={null}><PendingOperationsPanel /></Suspense>
            {new URLSearchParams(search).get('returnTo') === '/analiz#ay-kapanisi' ? <Link to="/analiz#ay-kapanisi" className="mb-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary">← Ay kapanış kontrolüne dön</Link> : null}
            <Outlet />
            {pathname !== '/kartlar' && <RelatedTasks pathname={pathname} />}
          </PullToRefresh>
        </main>

        <BottomNav menuOpen={menuOpen} onToggleMenu={() => setMenuKey(current => current === key ? null : key)} />
        {menuOpen ? <>
          <button type="button" aria-hidden tabIndex={-1} onClick={closeMenu} className="fixed inset-0 z-40 cursor-default bg-[var(--overlay)]" />
          <div ref={menuRef} id="diger-sayfalar" role="dialog" aria-modal="true" aria-label="Diğer sayfalar" tabIndex={-1} className="motion-panel fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border border-line bg-raised px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-[var(--shadow-floating)] focus:outline-none md:inset-x-auto md:bottom-6 md:right-6 md:w-96 md:rounded-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Diğer sayfalar</h2>
              <button type="button" onClick={closeMenu} aria-label="Diğer sayfaları kapat" className="shell-tool"><X size={20} aria-hidden="true" /></button>
            </div>
            <nav aria-label="Diğer sayfalara git" className="grid gap-2 py-3">
              {overflowNavItems.map(item => <NavLink key={item.to} to={item.to} onClick={closeMenu} className={({ isActive }) => cn('flex min-h-14 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold', isActive ? 'border-primary/30 bg-accent text-primary' : 'border-line text-ink hover:bg-muted')}><item.icon size={19} className="shrink-0" aria-hidden="true" /><span>{item.label}<span aria-hidden="true" className="block text-xs font-normal text-ink-muted">{routeSubtitle(item.to)}</span></span></NavLink>)}
            </nav>
            <div className="border-t border-line pt-2">
              <ThemeControl preference={preference} onChange={chooseTheme} compact />
              <button type="button" onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-ink-muted hover:bg-muted hover:text-ink"><LogOut size={18} aria-hidden="true" />Çıkış yap</button>
            </div>
          </div>
        </> : null}
      </div>
    </div>
  )
}

function RailLink({ item }: { item: (typeof primaryNavItems)[number] }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) => cn(
        'relative flex min-h-11 items-center gap-2.5 rounded-xl px-2 text-sm font-medium transition-colors lg:px-3',
        isActive ? 'bg-accent font-bold text-primary' : 'text-ink-muted hover:bg-muted hover:text-ink',
      )}
    >
      {({ isActive }) => <>
        <item.icon size={18} strokeWidth={isActive ? 2.15 : 1.75} className="shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </>}
    </NavLink>
  )
}

function ThemeControl({ preference, onChange, compact = false }: {
  preference: ThemePreference
  onChange: (value: ThemePreference) => void
  compact?: boolean
}) {
  return (
    <label className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-ink-muted">
      <MonitorSmartphone size={17} className="shrink-0" aria-hidden="true" />
      <span className={cn('font-medium md:sr-only lg:not-sr-only', compact && 'md:not-sr-only')}>Tema</span>
      <span className={cn('relative ml-auto min-w-0', !compact && 'md:w-full lg:w-auto')}>
        <select value={preference} onChange={event => onChange(event.currentTarget.value as ThemePreference)} className="min-h-11 w-full cursor-pointer appearance-none rounded-lg bg-muted py-1 pl-2.5 pr-7 text-xs font-semibold text-ink">
          <option value="system">Sistem</option>
          <option value="light">Açık</option>
          <option value="dark">Koyu</option>
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2" aria-hidden="true" />
      </span>
    </label>
  )
}
