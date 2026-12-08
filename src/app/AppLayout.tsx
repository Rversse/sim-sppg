import { useEffect, useRef, useState } from 'react'
import appBrandIcon from '../../fav.svg'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Calculator,
  ChevronDown,
  CreditCard,
  ExternalLink,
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
import { supabase } from '@/lib/supabase'
import { canAccess, type Permission } from '@/features/auth/role-policy'
import { useAuth } from '@/features/auth/use-auth'
import { useToast } from '@/features/ui/toast-context'

type NavigationItem = {
  label: string
  to: string
  permission: Permission
  pageTitle: string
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
const externalLinks = [
  { label: 'Maker-Pencairan', href: 'https://rversse.github.io/maker-pencairan/' },
  { label: 'Pencairan-Gen', href: 'https://rversse.github.io/catatan-pencairan-gen/' }
]
function getPageTitle(pathname: string) {
  return (
    navigationSections
      .flatMap((section) => section.items)
      .find(({ to }) => pathname === to)?.pageTitle ??
    (pathname === '/real-import' ? 'Belanja Harian Real' : '')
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
  const { pathname } = useLocation()
  const versionStatus = useAppVersionStatus()
  const [collapsedSections, setCollapsedSections] = useState<string[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [reloadConfirmationOpen, setReloadConfirmationOpen] = useState(false)
  const [reloadAcknowledged, setReloadAcknowledged] = useState(false)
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
  const visibleSections = user?.role === 'koperasi'
    ? [{ label: '', items: [koperasiRealNavigationItem] }]
    : navigationSections
        .map((section) => ({
          ...section,
          items: section.items
            .filter((item) => canAccess(user?.role, item.permission))
            .sort((a, b) => a.label.localeCompare(b.label, 'id', { sensitivity: 'base' }))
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
  useEffect(() => {
    if (versionStatus !== 'update') {
      setReloadConfirmationOpen(false)
      setReloadAcknowledged(false)
    }
  }, [versionStatus])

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
          {user?.role === 'admin' ? (
            <>
              <a
                className="app-brand-switch"
                href="https://rversse.github.io/maker-pencairan/"
                target="_blank"
                rel="noreferrer"
              >
                <span className="app-brand-switch-mark" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M6 3.75h8l4 4v12.5H6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <path d="M14 3.75v4h4M9 12h6M9 15.5h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                </span>
                <span>Maker-Pencairan</span>
                <svg className="app-brand-switch-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M8 16 16 8M9 8h7v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
              <a
                className="app-brand-switch"
                href="https://rversse.github.io/catatan-pencairan-gen/"
                target="_blank"
                rel="noreferrer"
              >
                <span className="app-brand-switch-mark" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M6 3.75h8l4 4v12.5H6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    <path d="M14 3.75v4h4M9 12h6M9 15.5h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                </span>
                <span>Pencairan-Gen</span>
                <svg className="app-brand-switch-arrow" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M8 16 16 8M9 8h7v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </>
          ) : null}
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
                        onMouseEnter={() => preloadPage(item.to)}
                        onFocus={() => preloadPage(item.to)}
                        className={({ isActive }) =>
                          `app-nav-link${isActive ? ' is-active' : ''}`
                        }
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
              <h1 className="app-page-title">{user?.role === 'koperasi' ? 'Belanja Harian Real' : getPageTitle(pathname)}</h1>
            </div>
          </div>
          <div className="app-user">
            <div className={`app-version-status app-version-status--header is-${versionStatus}`} role="status" aria-live="polite">
              <span className="app-version-status-title">
                {versionStatus === 'current'
                  ? 'Versi Terbaru'
                  : versionStatus === 'update'
                    ? 'Update tersedia'
                    : versionStatus === 'checking'
                      ? 'Memeriksa Versi'
                      : 'Status Versi Tidak Tersedia'}
              </span>
              {versionStatus === 'update' ? (
                <>
                  <button
                    type="button"
                    className="app-version-reload-button"
                    aria-expanded={reloadConfirmationOpen}
                    aria-controls="app-version-reload-confirm"
                    onClick={() => {
                      setReloadConfirmationOpen((open) => !open)
                      setReloadAcknowledged(false)
                    }}
                  >
                    Muat Ulang
                  </button>
                  <div
                    className="app-version-reload-confirm"
                    id="app-version-reload-confirm"
                    hidden={!reloadConfirmationOpen}
                  >
                    <span className="app-version-reload-warning">Simpan semua perubahan dan transaksi sebelum melanjutkan.</span>
                    <label className="app-version-reload-check">
                      <input
                        type="checkbox"
                        checked={reloadAcknowledged}
                        onChange={(event) => setReloadAcknowledged(event.target.checked)}
                      />
                      <span>Sudah disimpan</span>
                    </label>
                    <div className="app-version-reload-actions">
                      <button
                        type="button"
                        className="app-version-reload-cancel"
                        onClick={() => {
                          setReloadConfirmationOpen(false)
                          setReloadAcknowledged(false)
                        }}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="app-version-reload-button"
                        disabled={!reloadAcknowledged}
                        onClick={() => window.location.reload()}
                      >
                        Lanjutkan
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
            {user?.role !== 'koperasi' ? <VehicleExpiryNotification /> : null}
            <span className="app-user-role">{getRoleLabel(user?.role)}</span>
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
                          className={({ isActive }) =>
                            `app-menu-link${isActive ? ' is-active' : ''}`
                          }
                        >
                          <Icon aria-hidden="true" />
                          <span>{item.label}</span>
                        </NavLink>
                      )
                    })}
                  </section>
                ))}
                {user?.role === 'admin' ? (
                  <section className="app-menu-section">
                    <h2>Aplikasi lain</h2>
                    {externalLinks.map((link) => (
                      <a
                        key={link.href}
                        className="app-menu-link"
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink aria-hidden="true" />
                        <span>{link.label}</span>
                      </a>
                    ))}
                  </section>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
