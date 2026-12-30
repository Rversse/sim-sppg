import { useEffect, useRef, useState } from 'react'
import appBrandIcon from '../../fav.svg'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Calculator,
  ChevronDown,
  CreditCard,
  FileBarChart,
  FileUp,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  ShoppingBasket,
  Store,
  Truck,
  UtensilsCrossed,
  Users,
  X,
  type LucideIcon
} from 'lucide-react'
import { VehicleExpiryNotification } from '@/components/ui/VehicleExpiryNotification'
import { preloadPage } from '@/app/lazy-pages'
import { canAccess, type Permission } from '@/features/auth/role-policy'
import { useAuth } from '@/features/auth/use-auth'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/features/ui/toast-context'

type NavigationItem = {
  label: string
  to: string
  permission: Permission
  pageTitle: string
  makerView?: 'workspace' | 'ops-real' | 'history' | 'admin'
}
type NavigationSection = { label: string; items: NavigationItem[] }
const navigationSections: NavigationSection[] = [
  {
    label: '',
    items: [
      {
        label: 'Dashboard',
        to: '/dashboard',
        permission: 'dashboard.view',
        pageTitle: 'Dashboard'
      }
    ]
  },
  {
    label: 'Modul Pencairan',
    items: [
      { label: 'Pencairan', to: '/maker-pencairan', permission: 'maker-pencairan.view', pageTitle: 'Maker-Pencairan', makerView: 'workspace' },
      { label: 'Operasional Real', to: '/maker-pencairan/ops-real', permission: 'maker-pencairan.view', pageTitle: 'Maker-Pencairan', makerView: 'ops-real' },
      { label: 'Riwayat', to: '/maker-pencairan/riwayat', permission: 'maker-pencairan.view', pageTitle: 'Maker-Pencairan', makerView: 'history' },
      { label: 'Admin Panel', to: '/maker-pencairan/admin', permission: 'maker-pencairan.view', pageTitle: 'Maker-Pencairan', makerView: 'admin' }
    ]
  },
  {
    label: 'Master Data',
    items: [
      {
        label: 'Data Dapur',
        to: '/master/kitchen',
        permission: 'kitchen.view',
        pageTitle: 'Data Dapur'
      },
      {
        label: 'Data Rekening',
        to: '/master/disbursement-accounts',
        permission: 'disbursement-accounts.view',
        pageTitle: 'Data Rekening'
      },
      {
        label: 'Data Kendaraan',
        to: '/master/vehicle',
        permission: 'vehicle.view',
        pageTitle: 'Data Kendaraan'
      },
      {
        label: 'Data Supplier',
        to: '/master/supplier',
        permission: 'supplier.view',
        pageTitle: 'Data Supplier'
      }
    ]
  },
  {
    label: 'Transaksi',
    items: [
      {
        label: 'Transaksi Harian',
        to: '/bank',
        permission: 'bank.view',
        pageTitle: 'Transaksi Bank'
      },
      {
        label: 'Import Pencairan',
        to: '/maker-import',
        permission: 'maker-import.view',
        pageTitle: 'Import Maker'
      },
    ]
  },
  {
    label: 'Laporan',
    items: [
      {
        label: 'Harian',
        to: '/reports',
        permission: 'reports.view',
        pageTitle: 'Laporan'
      },
      {
        label: 'Simulasi Insentif',
        to: '/salary-calculation',
        permission: 'salary-calculation.view',
        pageTitle: 'Perhitungan Insentif'
      },
      {
        label: 'KPM',
        to: '/kpm-report',
        permission: 'kpm-history.view',
        pageTitle: 'Laporan KPM'
      }
    ]
  }
]
const navIcons: Record<string, LucideIcon> = {
  '/dashboard': LayoutDashboard,
  '/master/kitchen': UtensilsCrossed,
  '/master/disbursement-accounts': CreditCard,
  '/master/vehicle': Truck,
  '/master/supplier': Store,
  '/bank': Landmark,
  '/maker-import': FileUp,
  '/maker-pencairan': Landmark,
  '/maker-pencairan/ops-real': ShoppingBasket,
  '/maker-pencairan/riwayat': FileBarChart,
  '/maker-pencairan/admin': Users,
  '/reports': FileBarChart,
  '/salary-calculation': Calculator,
  '/kpm-report': Users,
  '/real-import': ShoppingBasket
}
const mobileLabels: Record<string, string> = {
  '/bank': 'Bank',
  '/maker-import': 'Import'
}
const primaryMobilePaths = ['/dashboard', '/bank', '/reports', '/maker-import']
function getPageTitle(pathname: string) {
  return (
    navigationSections
      .flatMap((section) => section.items)
      .find(({ to }) => pathname === to)?.pageTitle ??
    (pathname === '/real-import' ? 'Belanja Harian Real' : pathname.startsWith('/maker-pencairan') ? 'Maker-Pencairan' : '')
  )
}
function getRoleLabel(role: string | undefined) {
  switch (role) {
    case 'admin':
      return 'Admin'
    case 'operator':
      return 'Operator'
    case 'viewer':
      return 'Viewer'
    case 'koperasi':
      return 'Koperasi'
    case 'accountant':
      return 'Akuntan'
    default:
      return 'User'
  }
}

type VersionStatus = 'checking' | 'current' | 'update' | 'unavailable'

const APP_BUILD_VERSION = import.meta.env.VITE_APP_VERSION

function useAppVersionStatus(): VersionStatus {
  const [status, setStatus] = useState<VersionStatus>('checking')

  useEffect(() => {
    let active = true
    let checking = false

    const checkVersion = async () => {
      if (checking) return
      checking = true
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}version.json?check=${Date.now()}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        })
        if (!response.ok) throw new Error(`Version check failed: ${response.status}`)
        const latest = (await response.json()) as { version?: string }
        if (!latest.version || !APP_BUILD_VERSION) throw new Error('Version information is missing')
        if (active) setStatus(latest.version === APP_BUILD_VERSION ? 'current' : 'update')
      } catch (error) {
        console.warn('Tidak dapat memeriksa versi aplikasi:', error)
        if (active) setStatus('unavailable')
      } finally {
        checking = false
      }
    }

    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') void checkVersion()
    }

    void checkVersion()
    const intervalId = window.setInterval(() => void checkVersion(), 60_000)
    document.addEventListener('visibilitychange', checkWhenVisible)
    window.addEventListener('pageshow', checkWhenVisible)
    window.addEventListener('focus', checkWhenVisible)

    return () => {
      active = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', checkWhenVisible)
      window.removeEventListener('pageshow', checkWhenVisible)
      window.removeEventListener('focus', checkWhenVisible)
    }
  }, [])

  return status
}

export function AppLayout() {
  const { user } = useAuth()
  const { success, error } = useToast()
  const { pathname, search } = useLocation()
  const searchParams = new URLSearchParams(search)
  const [makerAccountantIdentity, setMakerAccountantIdentity] = useState<{ userId: string; name: string } | null>(null)

  useEffect(() => {
    if (user?.role !== 'accountant' || !pathname.startsWith('/maker-pencairan')) return
    let active = true
    const accountId = user.id
    void supabase.functions.invoke('maker-auth', { body: { action: 'credential_status' } })
      .then(({ data, error }) => {
        if (!active) return
        const name = !error && typeof data?.user?.display_name === 'string'
          ? data.user.display_name.trim()
          : ''
        setMakerAccountantIdentity({
          userId: accountId,
          name: name && name !== 'Nama Akuntan belum diatur' ? name : 'Akuntan'
        })
      })
      .catch(() => {
        if (active) setMakerAccountantIdentity({ userId: accountId, name: 'Akuntan' })
      })
    return () => { active = false }
  }, [user?.id, user?.role, pathname])
  const isAccountantPreview = user?.role === 'admin' && pathname.startsWith('/maker-pencairan') && Boolean(searchParams.get('preview_user') && searchParams.get('preview_kitchen'))
  const versionStatus = useAppVersionStatus()
  const [collapsedSections, setCollapsedSections] = useState<string[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const menuWasOpenRef = useRef(false)
  useEffect(() => {
    if (menuWasOpenRef.current && !menuOpen) menuTriggerRef.current?.focus()
    menuWasOpenRef.current = menuOpen
  }, [menuOpen])
  const koperasiRealNavigationItem: NavigationItem = {
    label: 'Belanja Harian Real',
    to: '/real-import',
    permission: 'real-import.view',
    pageTitle: 'Belanja Harian Real'
  }
  const visibleSections = isAccountantPreview
    ? navigationSections
        .filter((section) => section.label === 'Modul Pencairan')
        .map((section) => ({
          ...section,
          items: section.items
            .filter((item) => item.makerView && item.makerView !== 'admin')
            .map((item) => ({
              ...item,
              to: `${item.to}?preview_user=${encodeURIComponent(searchParams.get('preview_user') ?? '')}&preview_kitchen=${encodeURIComponent(searchParams.get('preview_kitchen') ?? '')}&preview_name=${encodeURIComponent(searchParams.get('preview_name') ?? '')}`
            }))
        }))
    : user?.role === 'koperasi'
    ? [{ label: '', items: [koperasiRealNavigationItem] }]
    : user?.role === 'accountant'
      ? navigationSections
          .filter((section) => section.label === 'Modul Pencairan')
          .map((section) => ({ ...section, items: section.items.filter((item) => item.makerView !== 'admin') }))
    : navigationSections
        .map((section) => ({
          ...section,
          items: section.items
            .filter((item) => canAccess(user?.role, item.permission) && (item.makerView !== 'admin' || user?.role === 'admin'))
            .sort((a, b) => section.label === 'Modul Pencairan' ? 0 : a.label.localeCompare(b.label, 'id', { sensitivity: 'base' }))
        }))
        .filter((section) => section.items.length > 0)
  const visibleNavigation = visibleSections.flatMap((section) => section.items)
  const hasOverflow = visibleNavigation.length > 5
  const mobileNavItems = hasOverflow
    ? primaryMobilePaths
        .map((path) => visibleNavigation.find((item) => item.to === path))
        .filter((item): item is NavigationItem => Boolean(item))
    : visibleNavigation
  const overflowActive = hasOverflow && !mobileNavItems.some((item) => item.to === pathname)
  async function handleLogout() {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) {
      console.error('Logout gagal:', signOutError)
      error('Gagal keluar', signOutError.message)
      return
    }
    success('Berhasil keluar', 'Sesi Anda telah diakhiri.')
  }
  return (
    <div className={'app-shell' + (user?.role === 'koperasi' ? ' is-koperasi' : '')}>
      {user?.role !== 'koperasi' ? <aside className="app-sidebar">
        <div className="app-brand">
          <NavLink to="/dashboard" className="app-brand-home" aria-label="Dashboard">
            <span className="app-brand-mark" aria-hidden="true">
              <img src={appBrandIcon} alt="" />
            </span>
          </NavLink>

        </div>
        <nav className="app-nav" aria-label="Navigasi utama">
          {visibleSections.map((section) => (
            <div className="app-nav-section" key={section.label}>
              {section.label ? (
                <button
                  type="button"
                  className="app-nav-section-toggle"
                  aria-expanded={!collapsedSections.includes(section.label)}
                  aria-controls={`nav-section-${section.label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => setCollapsedSections((current) =>
                    current.includes(section.label)
                      ? current.filter((label) => label !== section.label)
                      : [...current, section.label]
                  )}
                >
                  <span className="app-nav-section-label">{section.label}</span>
                  <ChevronDown
                    className="app-nav-section-chevron"
                    aria-hidden="true"
                  />
                </button>
              ) : null}
              {(!section.label || !collapsedSections.includes(section.label)) ? (
                <div
                  className="app-nav-section-items"
                  id={section.label ? `nav-section-${section.label.toLowerCase().replace(/\s+/g, '-')}` : undefined}
                >
                  {section.items.map((item) => {
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        viewTransition
                        onMouseEnter={() => preloadPage(item.makerView ? '/maker-pencairan' : item.to)}
                        onFocus={() => preloadPage(item.makerView ? '/maker-pencairan' : item.to)}
                        className={({ isActive }) => {
                          const selected = item.makerView
                            ? pathname === item.to.split('?')[0] || (item.makerView === 'workspace' && pathname === '/maker-pencairan/preview')
                            : isActive
                          return `app-nav-link${selected ? ' is-active' : ''}`
                        }}
                        aria-label={item.label}
                      >
                        <span className="app-nav-label">{item.label}</span>
                      </NavLink>
                    )
                  })}
                </div>
              ) : null}
            </div>
          ))}
        </nav>
      </aside> : null}
      <div className="app-content">
        <header className="app-header">
          <div className="app-header-left">
            <div className="app-page-heading">
              <h1 className="app-page-title">{user?.role === 'koperasi' ? 'Belanja Harian Real' : user?.role === 'accountant' && pathname.startsWith('/maker-pencairan') ? (makerAccountantIdentity?.userId === user.id ? makerAccountantIdentity.name : 'Akuntan') : getPageTitle(pathname)}</h1>
            </div>
          </div>
          <div className="app-user">
            <div className={`app-version-status app-version-status--header is-${versionStatus}`} role="status" aria-live="polite">
              <span className="app-version-status-title">
                {versionStatus === 'current'
                  ? 'Versi Terbaru'
                  : versionStatus === 'update'
                    ? 'Update Tersedia'
                    : versionStatus === 'checking'
                      ? 'Memeriksa Versi'
                      : 'Status Versi Tidak Tersedia'}
              </span>
              {versionStatus === 'update' ? (
                <button
                  type="button"
                  className="app-version-reload-button"
                  onClick={() => {
                    const confirmed = window.confirm(
                      'Simpan pekerjaan yang sedang berlangsung terlebih dahulu. Muat ulang SIM-SPPG sekarang?'
                    )
                    if (confirmed) window.location.reload()
                  }}
                >
                  Muat Ulang
                </button>
              ) : null}
            </div>
            {user?.role !== 'koperasi' ? <VehicleExpiryNotification /> : null}
            <span className="app-user-role">{isAccountantPreview ? "Pratinjau Akuntan" : getRoleLabel(user?.role)}</span>
            <button
              type="button"
              className="app-logout-button"
              onClick={() => void handleLogout()}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut aria-hidden="true" />
            </button>
          </div>
        </header>
        <main className="app-main">
          <Outlet />
        </main>
      </div>
      {user?.role !== 'koperasi' ? (
        <>
          <nav className="app-mobile-nav" aria-label="Navigasi mobile">
            {mobileNavItems.map((item) => {
              const Icon = navIcons[item.to] ?? LayoutDashboard
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  viewTransition
                  onTouchStart={() => preloadPage(item.to)}
                  onFocus={() => preloadPage(item.to)}
                  className={({ isActive }) =>
                    `app-mobile-link${isActive ? ' is-active' : ''}`
                  }
                  aria-label={item.label}
                >
                  <Icon aria-hidden="true" />
                  <span>{mobileLabels[item.to] ?? item.label}</span>
                </NavLink>
              )
            })}
            {hasOverflow ? (
              <button
                type="button"
                className={`app-mobile-link${overflowActive ? ' is-active' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(true)}
                ref={menuTriggerRef}
                aria-controls="app-menu-dialog"
              >
                <Menu aria-hidden="true" />
                <span>Menu</span>
              </button>
            ) : null}
          </nav>
          {menuOpen ? (
            <div
              className="app-menu-sheet"
              id="app-menu-dialog"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setMenuOpen(false)
                  return
                }
                if (event.key !== 'Tab') return
                const focusable = Array.from(
                  event.currentTarget.querySelectorAll<HTMLElement>(
                    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
                  )
                )
                if (focusable.length === 0) {
                  event.preventDefault()
                  return
                }
                const first = focusable[0]
                const last = focusable[focusable.length - 1]
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault()
                  last.focus()
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault()
                  first.focus()
                }
              }}
            >
              <button
                type="button"
                className="app-menu-backdrop"
                aria-label="Tutup menu"
                tabIndex={-1}
                onClick={() => setMenuOpen(false)}
              />
              <div className="app-menu-panel">
                <div className="app-menu-head">
                  <strong>Menu</strong>
                  <button
                    type="button"
                    className="app-menu-close"
                    aria-label="Tutup menu"
                    autoFocus
                    onClick={() => setMenuOpen(false)}
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
                {visibleSections.map((section) => (
                  <section className="app-menu-section" key={section.label || 'main'}>
                    {section.label ? <h2>{section.label}</h2> : null}
                    {section.items.map((item) => {
                      const Icon = navIcons[item.to] ?? LayoutDashboard
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          viewTransition
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) => {
                            const selected = item.makerView
                              ? pathname === item.to.split('?')[0] || (item.makerView === 'workspace' && pathname === '/maker-pencairan/preview')
                              : isActive
                            return `app-menu-link${selected ? ' is-active' : ''}`
                          }}
                        >
                          <Icon aria-hidden="true" />
                          <span>{item.label}</span>
                        </NavLink>
                      )
                    })}
                  </section>
                ))}

              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
