import { Eye, EyeOff, LogOut, MonitorSmartphone, Moon, Sun, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useDailyNetWorthSnapshot } from '../app/useDailyNetWorthSnapshot'
import { useAuth } from '../auth/useAuth'
import { BalancePrivacyProvider, useBalancePrivacy } from '../hooks/useBalancePrivacy'
import { usePushSubscriptionSync } from '../hooks/usePushSubscriptionSync'
import { useTheme } from '../hooks/useTheme'
import { cn } from '../lib/utils'
import { BottomNav } from './BottomNav'
import { contentWidthClass, overflowNavItems, primaryNavItems, routeSubtitle, routeTitle, secondaryNavItems } from './navigation'
import { PullToRefresh } from './PullToRefresh'
import { QuickActionsButton, QuickActionsProvider } from './QuickActions'
import { useDialogA11y } from './ui/use-dialog-a11y'
import { useBodyScrollLock } from './ui/use-body-scroll-lock'
import { FinanceDataStatus } from './FinanceDataStatus'
import { FeatureExplorerLauncher } from './FeatureExplorerLauncher'
const PendingOperationsPanel = lazy(() => import('./finance/PendingOperationsPanel').then(module => ({ default: module.PendingOperationsPanel })))

/**
 * Uygulama kabuğu — Şerit (`4e`). Kart yok, gölge yok: rail sayfadan 1px
 * `line-strong` ile ayrılır, başlık satırı yine 1px çizgiyle biter.
 *
 * Kırılımlar (README): <768px alt bar + tek kolon · 768–1024px etiketli kompakt
 * rail (144px) · ≥1024px tam rail (216px). Tasarımın 1100px sınırı Tailwind'in `lg`
 * (1024) değerine yuvarlandı — özel bir kırılım açmaya değmiyor.
 */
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
  const { pathname, search, key } = useLocation()
  const enteringExpense = pathname === '/kartlar' && new URLSearchParams(search).get('panel') === 'manuel'
  const title = enteringExpense ? 'Harcama ekle' : routeTitle(pathname)
  const subtitle = enteringExpense ? 'Hesap veya kart harcamasını kaydet' : routeSubtitle(pathname)
  useEffect(() => { document.title = `${title} · Denge` }, [title])
  const { signOut, user } = useAuth()
  // Günlük net değer fotoğrafı: hangi sayfayla açılırsa açılsın alınır.
  useDailyNetWorthSnapshot()
  // Ölmüş/silinmiş push aboneliğini sessizce onarır (ayar panelini beklemeden).
  usePushSubscriptionSync(user?.id)
  const contentWidth = contentWidthClass(pathname)
  const { preference, chooseTheme } = useTheme()
  const nextTheme = preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system'
  const themeLabel = `Tema: ${preference === 'system' ? 'Sistem' : preference === 'light' ? 'Açık' : 'Koyu'}. ${nextTheme === 'system' ? 'Sistem temasına dön' : nextTheme === 'light' ? 'Açık temaya geç' : 'Koyu temaya geç'}`
  const [menuKey, setMenuKey] = useState<string | null>(null)
  const menuOpen = menuKey === key
  const { hidden: balancesHidden, toggleHidden: toggleBalancesHidden } = useBalancePrivacy()
  const closeMenu = useCallback(() => setMenuKey(null), [setMenuKey])
  // Diğer sayfalar Escape ile kapanır; odak alt bardaki tetikleyiciye döner.
  const menuRef = useDialogA11y<HTMLDivElement>(menuOpen, closeMenu)
  useBodyScrollLock(menuOpen)
  const menuDestination = useRef<string | null>(null)
  useEffect(() => {
    if (menuDestination.current !== pathname) return
    menuDestination.current = null
    // Scroll kilidi eski sayfanın konumunu bıraktıktan sonra yeni sayfa baştan açılır.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, key])

  return (
    <div className="min-h-dvh bg-page text-ink">
      {/* ── Sol rail ── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-36 flex-col border-r border-line-strong bg-raised md:flex lg:w-[216px]">
        <div className="flex h-full flex-col gap-4 overflow-y-auto px-2.5 py-4 lg:px-3.5">
          <div className="hidden px-2 lg:block">
            <p className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">Denge</p>
            <p className="mt-[3px] text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Kişisel finans</p>
          </div>

          <nav className="flex flex-1 flex-col gap-0.5">
            {primaryNavItems.map((item) => (
              <RailLink key={item.to} item={item} pathname={pathname} />
            ))}
          </nav>

          <div className="border-t border-line pt-3">
            <p className="mb-1 px-2.5 text-xs font-semibold text-ink-faint">Diğer</p>
            {secondaryNavItems.map((item) => (
              <RailLink key={item.to} item={item} pathname={pathname} />
            ))}
          </div>

          <div className="border-t border-line px-2 pt-3 lg:px-2.5">
            <p className="hidden truncate text-[12.5px] font-semibold text-ink lg:block">{user?.email ?? '—'}</p>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-1.5 inline-flex items-center gap-2 rounded-md text-[11px] text-ink-faint transition-colors duration-[120ms] hover:text-ink"
            >
              <LogOut size={13} aria-hidden="true" />
              <span className="hidden lg:inline">Çıkış yap</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ── İçerik ── */}
      <div className="flex min-h-dvh flex-col md:pl-36 lg:pl-[216px]">
        <header className="sticky top-0 z-20 bg-page px-5 pb-3 pt-[calc(env(safe-area-inset-top)+0.875rem)] md:px-6 lg:px-[34px] lg:pb-4 lg:pt-6">
          <div className={cn('mx-auto flex items-baseline justify-between gap-4 border-b border-line-strong pb-3 lg:pb-4', contentWidth)}>
            <div className="min-w-0">
              <h1 className="break-words font-display text-[15px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[17px] lg:text-[21px]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 hidden break-words text-[13px] text-ink-muted lg:block">{subtitle}</p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <FeatureExplorerLauncher />
              <button
                type="button"
                onClick={toggleBalancesHidden}
                aria-pressed={balancesHidden}
                aria-label={balancesHidden ? 'Tutarları göster' : 'Tutarları gizle'}
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-[7px] text-[12.5px] text-ink-muted transition-colors duration-[120ms] hover:bg-black/[.02] dark:hover:bg-white/[.03] lg:px-3"
              >
                {balancesHidden ? <EyeOff size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" /> : <Eye size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" />}
                <span className="hidden lg:inline">{balancesHidden ? 'Tutarları göster' : 'Tutarları gizle'}</span>
              </button>

              <button
                type="button"
                onClick={() => chooseTheme(nextTheme)}
                aria-label={themeLabel}
                title={themeLabel}
                className="hidden size-11 items-center justify-center rounded-lg border border-line-strong text-ink-muted transition-colors duration-[120ms] hover:bg-black/[.02] dark:hover:bg-white/[.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
              >
                {preference === 'system' ? <MonitorSmartphone size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" /> : preference === 'light' ? <Sun size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" /> : <Moon size={18} strokeWidth={1.8} className="text-primary" aria-hidden="true" />}
              </button>

              <QuickActionsButton />
            </div>
          </div>
        </header>

        <main
          className={cn(
            'mx-auto w-full flex-1 px-5 pt-2 md:px-6 lg:px-[34px] lg:pt-3',
            // Tek satırlık alt gezinme ve son kayıt için boşluk.
            'pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-14',
            contentWidth,
          )}
        >
          <PullToRefresh>
            <FinanceDataStatus />
            <Suspense fallback={null}><PendingOperationsPanel /></Suspense>
            {new URLSearchParams(search).get('returnTo') === '/analiz#ay-kapanisi' ? <Link to="/analiz#ay-kapanisi" className="mb-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary">← Ay kapanış kontrolüne dön</Link> : null}
            <Outlet />
          </PullToRefresh>
        </main>

        <BottomNav menuOpen={menuOpen} onToggleMenu={() => setMenuKey(current => current === key ? null : key)} />
        {menuOpen ? <>
          <button type="button" aria-hidden tabIndex={-1} onClick={closeMenu} className="fixed inset-0 z-40 cursor-default bg-[var(--overlay)]" />
          <div ref={menuRef} id="diger-sayfalar" role="dialog" aria-modal="true" aria-label="Diğer sayfalar" tabIndex={-1} className="motion-panel fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border border-line-strong bg-raised px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 focus:outline-none md:inset-x-auto md:bottom-6 md:right-6 md:w-96 md:rounded-2xl">
            <div className="flex items-center justify-between gap-3"><h2 className="text-base font-semibold">Diğer</h2><button type="button" onClick={closeMenu} aria-label="Diğer sayfaları kapat" className="grid size-11 place-items-center rounded-xl text-ink-muted hover:bg-primary/8"><X size={20} aria-hidden="true" /></button></div>
            <nav aria-label="Diğer sayfalara git" className="grid grid-cols-2 gap-2 py-3">
              {overflowNavItems.map(item => <NavLink key={item.to} to={item.to} onClick={() => { menuDestination.current = item.to; closeMenu() }} className={({ isActive }) => cn('flex min-h-16 items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary', isActive ? 'border-primary bg-primary/10 text-primary' : 'border-line-strong text-ink hover:border-primary/50')}><item.icon size={20} className="shrink-0 text-primary" aria-hidden="true" />{item.label}</NavLink>)}
            </nav>
            <div className="border-t border-line pt-2">
              <button type="button" onClick={() => chooseTheme(nextTheme)} aria-label={themeLabel} className="flex min-h-11 w-full items-center gap-3 py-2 text-sm text-ink-muted">
                {preference === 'system' ? <MonitorSmartphone size={18} aria-hidden="true" /> : preference === 'light' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                Tema: {preference === 'system' ? 'Sistem' : preference === 'light' ? 'Açık' : 'Koyu'}
              </button>
              <button type="button" onClick={() => void signOut()} className="flex min-h-11 w-full items-center gap-3 py-2 text-sm text-ink-muted"><LogOut size={18} aria-hidden="true" />Çıkış yap</button>
            </div>
          </div>
        </> : null}
      </div>
    </div>
  )
}

/**
 * Rail satırı. Orta genişlikte de etiket görünür; kullanıcı ikonları ezberlemek
 * zorunda kalmaz. `aria-label` bağlantıya her kırılımda kararlı bir ad verir.
 */
function RailLink({
  item,
  pathname,
}: {
  item: (typeof primaryNavItems)[number]
  pathname: string
}) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      title={item.label}
      aria-label={item.label}
      className={({ isActive }) => {
        const itemIsActive =
          isActive || ('activePaths' in item && (item.activePaths as readonly string[]).includes(pathname))
        return cn(
          'flex min-h-11 items-center gap-2.5 rounded-[8px] px-2.5 py-[9px] text-[13.5px] transition-colors duration-[120ms]',
          itemIsActive
            ? 'bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] font-semibold text-primary'
            : 'text-ink-muted hover:bg-[color-mix(in_srgb,var(--primary)_7%,transparent)]',
        )
      }}
    >
      {({ isActive }) => {
        const itemIsActive =
          isActive || ('activePaths' in item && (item.activePaths as readonly string[]).includes(pathname))
        return (
          <>
            <item.icon size={19} strokeWidth={itemIsActive ? 2.1 : 1.8} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </>
        )
      }}
    </NavLink>
  )
}
